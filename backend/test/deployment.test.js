import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { corsOptions, validateProductionEnvironment } from '../src/deployment.js';

test('production validates deployment settings without using external services', () => {
  const valid = {
    NODE_ENV: 'production', DATABASE_URL: 'postgresql://db.example.test/app',
    AUTH_TOKEN_SECRET: 'synthetic-signing-secret-for-deployment-test',
    GROQ_API_KEY: 'synthetic-groq', GEMINI_API_KEY: 'synthetic-gemini',
    AI_PRIMARY_PROVIDER: 'groq', AI_SECONDARY_PROVIDER: 'gemini',
    AI_LOCAL_UNLIMITED: 'false', OPENROUTER_ALLOW_PAID_MODELS: 'false',
  };
  assert.doesNotThrow(() => validateProductionEnvironment(valid));
  for (const [changes, error] of [
    [{ DATABASE_URL: 'https://db.example.test/app' }, /DATABASE_URL/],
    [{ AUTH_TOKEN_SECRET: 'test-only-secret-at-least-32-bytes-long' }, /AUTH_TOKEN_SECRET/],
    [{ GEMINI_API_KEY: '' }, /GEMINI_API_KEY/],
    [{ AI_PRIMARY_PROVIDER: 'openrouter' }, /AI_PRIMARY_PROVIDER/],
    [{ AI_LOCAL_UNLIMITED: 'true' }, /quota bypass/],
    [{ OPENROUTER_ALLOW_PAID_MODELS: 'true' }, /OpenRouter/],
    [{ NODE_TLS_REJECT_UNAUTHORIZED: '0' }, /TLS verification/],
  ]) assert.throws(() => validateProductionEnvironment({ ...valid, ...changes }), error);
});

test('CORS allows exact HTTPS production origins and loopback development origins', async (t) => {
  const oldMode = process.env.NODE_ENV;
  const oldOrigins = process.env.CORS_ALLOWED_ORIGINS;
  t.after(() => {
    if (oldMode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = oldMode;
    if (oldOrigins === undefined) delete process.env.CORS_ALLOWED_ORIGINS;
    else process.env.CORS_ALLOWED_ORIGINS = oldOrigins;
  });
  const permits = (env, origin) => new Promise(resolve => corsOptions(env).origin(origin, (_err, allowed) => resolve(allowed)));
  assert.equal(await permits({ NODE_ENV: 'development' }, 'http://127.0.0.1:5173'), true);
  assert.equal(await permits({ NODE_ENV: 'development' }, 'http://localhost:5173'), true);
  assert.equal(await permits({ NODE_ENV: 'production' }, 'https://other.example.test'), false);
  for (const origin of ['*', 'http://frontend.example.test', 'https://localhost', 'https://frontend.example.test/path']) {
    assert.throws(() => corsOptions({ NODE_ENV: 'production', CORS_ALLOWED_ORIGINS: origin }), /CORS_ALLOWED_ORIGINS/);
  }
  process.env.NODE_ENV = 'production';
  process.env.CORS_ALLOWED_ORIGINS = 'https://frontend.example.test, https://secondary.example.test';
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const endpoint = 'http://127.0.0.1:' + server.address().port + '/api/health';
  const preflight = await fetch(endpoint, { method: 'OPTIONS', headers: {
    origin: 'https://frontend.example.test', 'access-control-request-method': 'GET',
    'access-control-request-headers': 'authorization',
  } });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), 'https://frontend.example.test');
  assert.match(preflight.headers.get('access-control-allow-headers'), /authorization/i);
  assert.match(preflight.headers.get('vary'), /origin/i);
  for (const origin of ['https://frontend.example.test.evil.test', 'http://127.0.0.1:5173', 'null']) {
    const response = await fetch(endpoint, { headers: { origin } });
    assert.equal(response.headers.get('access-control-allow-origin'), null);
  }
  assert.equal((await fetch(endpoint)).status, 200);
});
