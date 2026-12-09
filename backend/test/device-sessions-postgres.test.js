import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../src/app.js';
import pool from '../src/db/pool.js';
import { ACCESS_LIFETIME_SECONDS, createAccessToken, hashPassword } from '../src/services/auth.js';

const password = 'synthetic-device-password';

test('device logout, rotation and ownership are enforced by PostgreSQL for accounts and guests', {
  skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1', timeout: 30_000,
}, async (t) => {
  const previousMode = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const ids = [];
  const server = createApp(pool).listen(0, '127.0.0.1');
  t.after(async () => {
    process.env.NODE_ENV = previousMode;
    await new Promise(resolve => server.close(resolve));
    await pool.query('DELETE FROM users WHERE id = ANY($1::integer[])', [ids]);
    await pool.end();
  });
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  async function request(path, { method = 'GET', token, cookie, body, optIn = true } = {}) {
    const res = await fetch(origin + path, {
      method, headers: {
        'user-agent': 'Synthetic test device',
        ...(optIn && { 'x-career-session': '1' }),
        ...(token && { authorization: 'Bearer ' + token }),
        ...(cookie && { cookie }),
        ...(body !== undefined && { 'content-type': 'application/json' }),
      }, body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = res.headers.get('set-cookie');
    return { status: res.status, cookie: setCookie?.split(';')[0], setCookie, cache: res.headers.get('cache-control'),
      data: res.status === 204 ? null : await res.json() };
  }
  const auth = (path, options) => request('/api/auth' + path, options);
  const me = (token) => auth('/me', { token });
  const sessions = (token) => auth('/sessions', { token });
  const refresh = ({ data, cookie }, overrides) => auth('/refresh', {
    method: 'POST', body: { session_id: data.session_id ?? data.device_session_id }, cookie, ...overrides,
  });
  const logout = ({ data, cookie }, token = data.access_token) => auth('/logout', {
    method: 'POST', body: { session_id: data.session_id }, cookie, token,
  });

  async function account() {
    const { rows: [user] } = await pool.query(`INSERT INTO users (email, password_hash, is_guest)
      VALUES ($1, $2, false) RETURNING id, email, is_guest, session_version`, [randomUUID() + '@example.test', await hashPassword(password)]);
    ids.push(user.id);
    return user;
  }
  const owner = await account();
  const outsider = await account();
  const login = (user, remember = false) => auth('/login', { method: 'POST', body: { email: user.email, password, remember } });
  const desktop = await login(owner, true);
  const phone = await login(owner);
  const unrelated = await login(outsider);
  assert.equal(desktop.status, 200);
  assert.equal(phone.status, 200);
  assert.equal(unrelated.status, 200);
  assert.equal(desktop.data.expires_in, ACCESS_LIFETIME_SECONDS);
  assert.match(desktop.setCookie, /^__Host-career-refresh=/);
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=None', 'Partitioned', 'Path=/', 'Expires=']) {
    assert.ok(desktop.setCookie.includes(flag), flag);
  }
  assert.doesNotMatch(phone.setCookie, /Expires=/);
  assert.equal(phone.cache, 'private, no-store');
  assert.equal('refresh_token' in phone.data, false);

  const fromDesktop = (await sessions(desktop.data.access_token)).data.sessions;
  assert.equal(fromDesktop.length, 2);
  assert.equal(fromDesktop.find(({ current }) => current).id, desktop.data.session_id);
  assert.deepEqual((await sessions(unrelated.data.access_token)).data.sessions.map(({ id }) => id), [unrelated.data.session_id]);
  const removePhone = (token) => auth('/sessions/' + phone.data.session_id, { method: 'DELETE', token });
  assert.equal((await removePhone(unrelated.data.access_token)).status, 404);
  assert.equal((await refresh(phone, { cookie: unrelated.cookie })).status, 401);
  assert.equal((await refresh(phone, { optIn: false })).status, 401);

  const oldClock = Date.now();
  const clock = t.mock.method(Date, 'now', () => oldClock - 2 * ACCESS_LIFETIME_SECONDS * 1000);
  const expiredToken = createAccessToken(owner, desktop.data.session_id);
  clock.mock.restore();
  const expired = await me(expiredToken);
  assert.equal(expired.status, 401);
  assert.equal(expired.data.code, 'access_token_expired');
  const [renewed, concurrent] = await Promise.all([refresh(desktop), refresh(desktop)]);
  assert.equal(renewed.status, 200);
  assert.equal(concurrent.status, 200);
  assert.notEqual(renewed.cookie, desktop.cookie);
  assert.equal(concurrent.cookie, renewed.cookie);
  assert.equal((await me(renewed.data.access_token)).status, 200);
  await pool.query("UPDATE auth_sessions SET last_seen_at = clock_timestamp() - interval '1 minute' WHERE id = $1", [desktop.data.session_id]);
  assert.equal((await refresh(desktop)).status, 401);
  assert.equal((await refresh(renewed)).status, 401);
  assert.equal((await me(renewed.data.access_token)).status, 401);
  assert.equal((await me(phone.data.access_token)).status, 200);

  const terminal = await login(owner);
  assert.equal((await removePhone(terminal.data.access_token)).status, 204);
  assert.equal((await me(phone.data.access_token)).status, 401);
  assert.equal((await refresh(phone)).status, 401);
  const loggedOut = await logout(terminal);
  assert.equal(loggedOut.status, 204);
  assert.match(loggedOut.setCookie, /Expires=Thu, 01 Jan 1970/);
  assert.equal((await logout(terminal)).status, 204);
  assert.equal((await me(terminal.data.access_token)).status, 401);
  assert.equal((await refresh(terminal)).status, 401);
  assert.equal((await me(unrelated.data.access_token)).status, 200);

  const absoluteExpiry = await login(owner);
  await pool.query("UPDATE auth_sessions SET expires_at = clock_timestamp() - interval '1 second' WHERE id = $1", [absoluteExpiry.data.session_id]);
  assert.equal((await refresh(absoluteExpiry)).status, 401);
  assert.equal((await me(absoluteExpiry.data.access_token)).status, 401);

  const beforePasswordChange = await login(owner);
  assert.equal((await auth('/password/change', { method: 'POST', token: beforePasswordChange.data.access_token,
    body: { current_password: password, new_password: password + '-new' } })).status, 204);
  assert.equal((await refresh(beforePasswordChange)).status, 401);
  assert.equal((await me(beforePasswordChange.data.access_token)).status, 401);

  const guest = await auth('/guest', { method: 'POST', body: {} });
  assert.equal(guest.status, 201);
  ids.push(guest.data.user.id);
  const draft = await request('/api/assessment/start', { method: 'POST', token: guest.data.access_token, body: { language: 'zh-CN' } });
  assert.equal(draft.status, 201);
  const guestRefresh = await refresh(guest);
  assert.equal(guestRefresh.status, 200);
  assert.equal(guestRefresh.data.user.id, guest.data.user.id);
  const draftPath = '/api/assessment/' + draft.data.assessment_id;
  assert.equal((await request(draftPath, { token: guestRefresh.data.access_token })).status, 200);
  assert.equal((await request(draftPath, { token: unrelated.data.access_token })).status, 404);

  const promoted = await auth('/register', { method: 'POST', token: guestRefresh.data.access_token,
    body: { email: randomUUID() + '@example.test', password, preferred_language: 'zh-CN' } });
  assert.equal(promoted.status, 201);
  assert.equal(promoted.data.user.id, guest.data.user.id);
  assert.equal(promoted.data.user.is_guest, false);
  assert.equal((await refresh(guestRefresh)).status, 401);
  assert.equal((await request(draftPath, { token: promoted.data.access_token })).status, 200);

  const implicitGuest = await request('/api/quiz/start', { method: 'POST', body: {} });
  assert.equal(implicitGuest.status, 201);
  ids.push(implicitGuest.data.user_id);
  assert.equal((await refresh(implicitGuest)).status, 200);

  const legacy = createAccessToken({ id: implicitGuest.data.user_id, is_guest: true });
  assert.equal((await me(legacy)).status, 200);
  const migrated = await auth('/session', { method: 'POST', token: legacy, body: {} });
  assert.equal(migrated.status, 200);
  assert.equal(migrated.data.user.id, implicitGuest.data.user_id);
  assert.equal((await me(legacy)).status, 401);
  assert.equal((await refresh(migrated)).status, 200);
});
