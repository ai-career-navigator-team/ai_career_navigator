import { randomUUID, timingSafeEqual } from 'node:crypto';
import { accountDigest, ACCESS_LIFETIME_SECONDS, authError, createAccessToken, sessionIdPattern } from './auth.js';
import { profileColumns, publicProfile } from './profile.js';

const day = 86_400;
const rotationGraceMs = 10_000;

function refreshSignature(id, generation) {
  return accountDigest('device-refresh', id, generation).toString('base64url');
}

function cookieSettings() {
  const secure = process.env.NODE_ENV === 'production';
  return {
    name: secure ? '__Host-career-refresh' : 'career-refresh',
    options: { httpOnly: true, secure, sameSite: secure ? 'none' : 'lax', partitioned: secure, path: '/' },
  };
}

export function usesSessionCookie(request) {
  return request.get('X-Career-Session') === '1';
}

export function readRefreshCookie(request) {
  if (!usesSessionCookie(request)) return null;
  const { name } = cookieSettings();
  const value = request.get('cookie')?.split(/;\s*/).find((part) => part.startsWith(name + '='))?.slice(name.length + 1);
  const [id, rawGeneration, supplied, extra] = value?.split('.') ?? [];
  if (!id || !sessionIdPattern.test(id) || !/^(?:0|[1-9]\d{0,9})$/.test(rawGeneration ?? '') ||
      !/^[A-Za-z0-9_-]{43}$/.test(supplied ?? '') || extra !== undefined) return null;
  const generation = Number(rawGeneration);
  if (!timingSafeEqual(Buffer.from(refreshSignature(id, generation)), Buffer.from(supplied))) return null;
  return { id, generation };
}

export function clearRefreshCookie(response) {
  const { name, options } = cookieSettings();
  response.clearCookie(name, options);
}

export function sessionResponse(request, response, user, session) {
  response.set('Cache-Control', 'private, no-store');
  if (usesSessionCookie(request)) {
    const { name, options } = cookieSettings();
    if (session.remember) options.expires = session.expires_at;
    response.cookie(name, `${session.id}.${session.refresh_generation}.${refreshSignature(session.id, session.refresh_generation)}`, options);
  }
  return {
    access_token: createAccessToken(user, session.id), token_type: 'Bearer',
    session_id: session.id, expires_in: ACCESS_LIFETIME_SECONDS,
  };
}

export async function createDeviceSession(database, user, request) {
  const remember = request.body?.remember === true && !user.is_guest;
  const device = (request.get('user-agent') ?? '').replace(/[\p{Cc}]/gu, '').slice(0, 200).toWellFormed();
  const { rows: [session] } = await database.query(
    `INSERT INTO auth_sessions (id, user_id, session_version, device, remember, expires_at)
     VALUES ($1, $2, $3, $4, $5, clock_timestamp() + $6 * interval '1 second')
     RETURNING id, remember, expires_at, refresh_generation`,
    [randomUUID(), user.id, user.session_version ?? 0, device, remember, (remember ? 30 : 14) * day],
  );
  return session;
}

export async function retireLegacyToken(database, auth) {
  const { rowCount } = await database.query(
    `INSERT INTO retired_legacy_access_tokens (digest, expires_at) VALUES ($1, to_timestamp($2))
     ON CONFLICT DO NOTHING`, [auth.legacyDigest, auth.expiresAt],
  );
  return rowCount === 1;
}

export async function refreshDeviceSession(database, credential) {
  const client = await database.connect();
  try {
    await client.query('BEGIN');
    const { rows: [row] } = await client.query(
      `SELECT u.*, s.id AS device_session_id, s.remember, s.expires_at, s.refresh_generation,
         s.last_seen_at + $2 * interval '1 millisecond' > clock_timestamp() AS within_grace
       FROM auth_sessions s JOIN LATERAL (
         SELECT ${profileColumns}, session_version FROM users WHERE id = s.user_id
       ) u ON u.session_version = s.session_version
       WHERE s.id = $1 AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp() FOR UPDATE OF s`,
      [credential.id, rotationGraceMs],
    );
    if (!row || credential.generation > row.refresh_generation) throw authError('Invalid or expired refresh session');
    if (credential.generation < row.refresh_generation &&
        !(row.within_grace && credential.generation === row.refresh_generation - 1)) {
      await client.query('UPDATE auth_sessions SET revoked_at = clock_timestamp() WHERE id = $1', [credential.id]);
      await client.query('COMMIT');
      return null;
    }

    let generation = row.refresh_generation;
    // Tabs sharing a cookie receive the same successor if their requests overlap.
    if (!row.within_grace || generation === 0) {
      await client.query(`UPDATE auth_sessions SET refresh_generation = refresh_generation + 1,
        last_seen_at = clock_timestamp() WHERE id = $1`, [credential.id]);
      generation++;
    }
    await client.query('COMMIT');
    return { user: row, profile: publicProfile(row), session: {
      id: row.device_session_id, remember: row.remember, expires_at: row.expires_at, refresh_generation: generation,
    } };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function listDeviceSessions(database, auth) {
  const { rows } = await database.query(
    `SELECT id, device, created_at, last_seen_at, expires_at, id = $3 AS current
     FROM auth_sessions WHERE user_id = $1 AND session_version = $2
       AND revoked_at IS NULL AND expires_at > clock_timestamp()
     ORDER BY last_seen_at DESC, id`, [auth.userId, auth.version, auth.sessionId ?? null],
  );
  return rows;
}

export async function revokeDeviceSession(database, id, auth) {
  const { rowCount } = await database.query(
    `UPDATE auth_sessions SET revoked_at = clock_timestamp()
     WHERE id = $1 AND revoked_at IS NULL${auth ? ' AND user_id = $2 AND session_version = $3' : ''}`,
    [id, ...(auth ? [auth.userId, auth.version] : [])],
  );
  return rowCount === 1;
}
