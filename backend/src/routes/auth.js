import { Router } from 'express';
import {
  assertAuthConfigured,
  authError,
  hashPassword,
  optionalAuthentication,
  requireAuthentication,
  requireAnyIdentity,
  sessionIdPattern,
  validateIdentity,
  verifyAccessToken,
  verifyPassword,
} from '../services/auth.js';
import { normalizeEmail, normalizeUsername, profileColumns, publicProfile, validatePassword, validateProfileUpdate } from '../services/profile.js';
import { limitAccountRequest } from '../services/account-security.js';
import {
  clearRefreshCookie, createDeviceSession, listDeviceSessions, readRefreshCookie, refreshDeviceSession,
  retireLegacyToken, revokeDeviceSession, sessionResponse, usesSessionCookie,
} from '../services/device-sessions.js';

function requestError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function sessionAction(handler) {
  return (request, response, next) => {
    response.set('Cache-Control', 'private, no-store');
    return handler(request, response).catch(next);
  };
}

function displayName(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || value.includes('\0') || value.trim().length > 120) throw requestError('display_name must be a string with at most 120 characters');
  return value.trim() || null;
}

async function createGuest(database) {
  const result = await database.query(
    `INSERT INTO users (display_name, background, is_guest)
     VALUES ('Guest', 'Career assessment participant', TRUE)
     RETURNING id, email, display_name, is_guest`,
  );
  return result.rows[0];
}

export default function createAuthRouter(database) {
  const router = Router();

  // Refresh and logout accept a refresh cookie independently of an expired access token.
  router.post('/refresh', sessionAction(async (request, response) => {
    const credential = readRefreshCookie(request);
    if (!credential || credential.id !== request.body?.session_id) throw authError('Invalid or expired refresh session');
    const result = await refreshDeviceSession(database, credential);
    if (!result) {
      clearRefreshCookie(response);
      throw authError('Invalid or expired refresh session');
    }
    return response.json({ ...sessionResponse(request, response, result.user, result.session), user: result.profile });
  }));

  router.post('/logout', sessionAction(async (request, response) => {
    const token = /^Bearer ([^\s]+)$/i.exec(request.get('authorization') ?? '')?.[1];
    let claims;
    if (token) {
      try {
        claims = verifyAccessToken(token);
      } catch (error) {
        if (error.status !== 401) throw error;
      }
    }
    const credential = readRefreshCookie(request);
    const matchingCookie = credential && credential.id === (claims?.sessionId ?? request.body?.session_id);
    if (claims?.sessionId) await revokeDeviceSession(database, claims.sessionId, claims);
    else if (matchingCookie) await revokeDeviceSession(database, credential.id);
    if (claims?.legacyDigest) await retireLegacyToken(database, claims);
    if (matchingCookie) clearRefreshCookie(response);
    return response.status(204).end();
  }));

  router.use(optionalAuthentication(database));

  router.post('/session', requireAnyIdentity, sessionAction(async (request, response) => {
    if (!usesSessionCookie(request) || !request.auth.legacyDigest) throw authError('A legacy session is required', 400);
    const client = await database.connect();
    try {
      await client.query('BEGIN');
      const { rows: [user] } = await client.query(`SELECT ${profileColumns}, session_version FROM users
        WHERE id = $1 AND session_version = $2 AND is_guest = $3 FOR UPDATE`,
      [request.auth.userId, request.auth.version, request.auth.isGuest]);
      if (!user || !(await retireLegacyToken(client, request.auth))) throw authError('Invalid bearer token');
      const session = await createDeviceSession(client, user, request);
      await client.query('COMMIT');
      return response.json({ ...sessionResponse(request, response, user, session), user: publicProfile(user) });
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }));

  router.get('/sessions', requireAnyIdentity, sessionAction(async (request, response) => {
    response.json({ sessions: await listDeviceSessions(database, request.auth) });
  }));

  router.delete('/sessions/:id', requireAnyIdentity, sessionAction(async (request, response) => {
    const { id } = request.params;
    if (!sessionIdPattern.test(id) || !(await revokeDeviceSession(database, id, request.auth))) {
      throw requestError('Device session not found', 404);
    }
    if (readRefreshCookie(request)?.id === id) clearRefreshCookie(response);
    response.status(204).end();
  }));

  router.post('/guest', async (request, response, next) => {
    try {
      if (request.auth) throw requestError('An identity is already active', 409);
      assertAuthConfigured();
      const user = await createGuest(database);
      const session = await createDeviceSession(database, user, request);
      return response.status(201).json({
        ...sessionResponse(request, response, user, session),
        user: publicProfile(user),
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/register', async (request, response, next) => {
    let client;
    try {
      if (request.auth && !request.auth.isGuest) throw requestError('Account is already authenticated', 409);
      const email = normalizeEmail(request.body?.email);
      const password = validatePassword(request.body?.password);
      const name = displayName(request.body?.display_name);
      const username = normalizeUsername(request.body?.username);
      const language = request.body?.preferred_language === undefined ? null
        : validateProfileUpdate({ preferred_language: request.body.preferred_language }).preferred_language;
      assertAuthConfigured();
      await limitAccountRequest(database, 'register', request.ip, 15, 3600);
      const passwordHash = await hashPassword(password);
      client = await database.connect();
      await client.query('BEGIN');

      let result;
      if (request.auth?.isGuest) {
        result = await client.query(
          `UPDATE users
           SET email = $2, password_hash = $3, display_name = COALESCE($4, display_name),
               username = $5, preferred_language = COALESCE($6, preferred_language), is_guest = FALSE,
               session_version = session_version + 1
           WHERE id = $1 AND is_guest = TRUE AND session_version = $7
           RETURNING ${profileColumns}, session_version`,
          [request.auth.userId, email, passwordHash, name, username, language, request.auth.version],
        );
        if (result.rows.length === 0) throw requestError('Guest account is no longer available', 409);
      } else {
        result = await client.query(
          `INSERT INTO users (email, password_hash, display_name, is_guest, username, preferred_language)
           VALUES ($1, $2, $3, FALSE, $4, COALESCE($5, 'en'))
           RETURNING ${profileColumns}, session_version`,
          [email, passwordHash, name, username, language],
        );
      }

      const user = result.rows[0];
      const session = await createDeviceSession(client, user, request);
      await client.query('COMMIT');
      return response.status(201).json({ ...sessionResponse(request, response, user, session), user: publicProfile(user) });
    } catch (error) {
      if (client) await client.query('ROLLBACK').catch(() => {});
      if (error.code === '23505') {
        error.status = 409;
        error.message = error.constraint === 'users_username_unique_idx'
          ? 'Username is already taken' : 'An account with this email already exists';
      }
      return next(error);
    } finally {
      client?.release();
    }
  });

  router.post('/login', async (request, response, next) => {
    try {
      const email = normalizeEmail(request.body?.email);
      const password = validatePassword(request.body?.password);
      assertAuthConfigured();
      await limitAccountRequest(database, 'login-ip', request.ip, 30, 900);
      await limitAccountRequest(database, 'login-email', email, 15, 900);
      const result = await database.query(
        `SELECT ${profileColumns}, password_hash, session_version
         FROM users WHERE lower(btrim(email)) = $1 AND is_guest = FALSE`,
        [email],
      );
      const user = result.rows[0];
      if (!user?.password_hash || !(await verifyPassword(password, user.password_hash))) {
        throw requestError('Email or password is incorrect', 401);
      }
      const session = await createDeviceSession(database, user, request);
      return response.json({ ...sessionResponse(request, response, user, session), user: publicProfile(user) });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/transfer', requireAuthentication, async (request, response, next) => {
    let client;
    try {
      const token = request.body?.guest_access_token;
      const guest = verifyAccessToken(token);
      if (!guest.isGuest || guest.userId === request.auth.userId) throw requestError('A valid guest access token is required');
      client = await database.connect();
      await client.query('BEGIN');
      const guestResult = await client.query('SELECT id FROM users WHERE id = $1 AND is_guest = TRUE FOR UPDATE', [guest.userId]);
      if (!guestResult.rows.length) throw requestError('Guest account is no longer available', 404);
      await validateIdentity(client, guest);
      const transfer = await client.query(
        'UPDATE quiz_sessions SET user_id = $2 WHERE user_id = $1 RETURNING id',
        [guest.userId, request.auth.userId],
      );
      await client.query('COMMIT');
      return response.json({ transferred_assessments: transfer.rows.length });
    } catch (error) {
      if (client) await client.query('ROLLBACK').catch(() => {});
      return next(error);
    } finally {
      client?.release();
    }
  });

  router.get('/me', requireAnyIdentity, async (request, response, next) => {
    try {
      const result = await database.query(
        `SELECT ${profileColumns}
         FROM users WHERE id = $1`,
        [request.auth.userId],
      );
      if (!result.rows.length) throw requestError('User not found', 404);
      return response.json({ user: publicProfile(result.rows[0]) });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
