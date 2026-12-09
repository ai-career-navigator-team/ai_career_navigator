import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const TOKEN_LIFETIME_SECONDS = 60 * 60 * 24 * 14;
export const ACCESS_LIFETIME_SECONDS = 15 * 60;
export const sessionIdPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const PASSWORD_SALT_BYTES = 16;
const PASSWORD_KEY_BYTES = 64;

export function authError(message, status = 401) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function tokenSecret() {
  const secret = process.env.AUTH_TOKEN_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw authError('Authentication is not configured', 503);
  }
  return secret;
}

export function assertAuthConfigured() {
  tokenSecret();
}

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function signature(input) {
  return createHmac('sha256', tokenSecret()).update(input).digest('base64url');
}

export function createAccessToken(user, sessionId) {
  const now = Math.floor(Date.now() / 1000);
  const sessionBound = typeof sessionId === 'string';
  const payload = encode({
    sub: user.id,
    guest: user.is_guest,
    ver: user.session_version ?? 0,
    iat: now,
    exp: now + (sessionBound ? ACCESS_LIFETIME_SECONDS : TOKEN_LIFETIME_SECONDS),
    ...(sessionBound && { sid: sessionId }),
  });
  const input = `${sessionBound ? 'v2' : 'v1'}.${payload}`;
  return `${input}.${signature(input)}`;
}

export function verifyAccessToken(token) {
  if (typeof token !== 'string' || token.length > 2048) throw authError('Invalid bearer token');
  const [format, payload, suppliedSignature, extra] = token.split('.');
  if (!['v1', 'v2'].includes(format) || !payload || !suppliedSignature || extra !== undefined) throw authError('Invalid bearer token');

  const input = `${format}.${payload}`;
  const expected = Buffer.from(signature(input));
  const supplied = Buffer.from(suppliedSignature);
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    throw authError('Invalid bearer token');
  }

  let claims;
  try {
    claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    throw authError('Invalid bearer token');
  }

  const version = claims?.ver ?? 0;
  if (!Number.isSafeInteger(claims?.sub) || claims.sub < 1 || !Number.isInteger(claims.exp) ||
      typeof claims.guest !== 'boolean' || !Number.isInteger(version) || version < 0 ||
      (format === 'v2' && (typeof claims.sid !== 'string' || !sessionIdPattern.test(claims.sid)))) {
    throw authError('Invalid bearer token');
  }
  if (claims.exp <= Math.floor(Date.now() / 1000)) {
    throw Object.assign(authError('Expired bearer token'), { authCode: 'access_token_expired' });
  }
  return { userId: claims.sub, isGuest: claims.guest, version,
    ...(format === 'v2' ? { sessionId: claims.sid } : { legacyDigest: accountDigest('legacy-access', token), expiresAt: claims.exp }),
  };
}

export function accountDigest(scope, ...values) {
  return createHmac('sha256', tokenSecret()).update(JSON.stringify([scope, ...values])).digest();
}

export async function validateIdentity(database, claims) {
  const { rows: [user] } = claims.sessionId
    ? await database.query(
      `SELECT u.id, u.is_guest, u.session_version FROM users u JOIN auth_sessions s ON s.user_id = u.id
       WHERE u.id = $1 AND s.id = $2 AND s.session_version = u.session_version
         AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp()`, [claims.userId, claims.sessionId],
    )
    : await database.query(
      `SELECT id, is_guest, session_version FROM users WHERE id = $1
       AND NOT EXISTS (SELECT 1 FROM retired_legacy_access_tokens WHERE digest = $2)`,
      [claims.userId, claims.legacyDigest],
    );
  if (!user || user.is_guest !== claims.isGuest || (user.session_version ?? 0) !== claims.version) {
    throw authError('Invalid bearer token');
  }
  return claims;
}

export async function hashPassword(password) {
  const salt = randomBytes(PASSWORD_SALT_BYTES);
  const derived = await scrypt(password, salt, PASSWORD_KEY_BYTES, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}

export async function verifyPassword(password, encoded) {
  if (typeof encoded !== 'string') return false;
  const [algorithm, n, r, p, saltText, keyText, extra] = encoded.split('$');
  if (algorithm !== 'scrypt' || n !== '16384' || r !== '8' || p !== '1' || !saltText || !keyText || extra) return false;
  try {
    const salt = Buffer.from(saltText, 'base64url');
    const expected = Buffer.from(keyText, 'base64url');
    if (salt.length !== PASSWORD_SALT_BYTES || expected.length !== PASSWORD_KEY_BYTES) return false;
    const actual = await scrypt(password, salt, PASSWORD_KEY_BYTES, { N: 16384, r: 8, p: 1 });
    return timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function optionalAuthentication(database) {
  return async (request, response, next) => {
    const header = request.get('authorization');
    if (header && !response.get('Cache-Control')) response.set('Cache-Control', 'private, no-store');
    if (!header) return next();
    const match = /^Bearer ([^\s]+)$/i.exec(header);
    if (!match) return next(authError('Authorization must use a bearer token'));

    try {
      request.auth = await validateIdentity(database, verifyAccessToken(match[1]));
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

export function requireAuthentication(request, response, next) {
  if (!request.auth || request.auth.isGuest) return next(authError('Authentication required', 401));
  return next();
}

export function requireAnyIdentity(request, response, next) {
  if (!request.auth) return next(authError('Authentication required', 401));
  return next();
}
