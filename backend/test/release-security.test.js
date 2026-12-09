import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { databaseOptions } from '../src/db/options.js';
import { migrationFiles } from '../src/db/migrate.js';
import { trustedProxies } from '../src/services/http-security.js';

test('proxy trust is explicit and production verifies remote PostgreSQL TLS', () => {
  assert.equal(trustedProxies({}), false);
  assert.deepEqual(trustedProxies({ TRUST_PROXY_CIDRS: '127.0.0.1, 192.0.2.0/24' }), ['127.0.0.1', '192.0.2.0/24']);
  for (const TRUST_PROXY_CIDRS of ['true', '192.0.2.1/0', '192.0.2.1/33', '::1/129', 'proxy.example.test']) {
    assert.throws(() => trustedProxies({ TRUST_PROXY_CIDRS }), /TRUST_PROXY_CIDRS/);
  }
  const production = { NODE_ENV: 'production' };
  const database = 'postgresql://db.example.test/app';
  for (const suffix of ['', '?sslmode=prefer', '?sslmode=disable', '?sslmode=verify-full&sslmode=disable', '?sslmode=verify-full&uselibpqcompat=true']) {
    assert.throws(() => databaseOptions({ ...production, DATABASE_URL: database + suffix }), /verify-full/);
  }
  assert.throws(() => databaseOptions({ ...production, DATABASE_URL: 'postgresql://localhost/app?host=db.example.test' }), /verify-full/);
  assert.doesNotThrow(() => databaseOptions({ ...production, DATABASE_URL: database + '?sslmode=verify-full' }));
  assert.doesNotThrow(() => databaseOptions({ ...production, DATABASE_URL: 'postgresql://localhost/app' }));
  assert.throws(() => databaseOptions({ ...production, DATABASE_URL: database + '?sslmode=verify-full', DATABASE_SSL_CA: 'invalid' }), /PEM/);
});

test('production HTTP secures readiness, throttle identity, logging and Swagger', async (t) => {
  const mode = process.env.NODE_ENV;
  const proxy = process.env.TRUST_PROXY_CIDRS;
  process.env.NODE_ENV = 'production';
  delete process.env.TRUST_PROXY_CIDRS;
  t.after(() => {
    if (mode === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = mode;
    if (proxy === undefined) delete process.env.TRUST_PROXY_CIDRS; else process.env.TRUST_PROXY_CIDRS = proxy;
  });
  const files = await migrationFiles();
  const logs = [];
  let ledger = files.slice(0, -1);
  const db = { query: async ({ text, query_timeout }) => {
    assert.equal(query_timeout, 3000);
    return { rows: text.includes('to_regclass') ? [{ ready: true }] : ledger.map((version) => ({ version })) };
  } };
  const app = createApp(db, { logRequest: (entry) => logs.push(entry), rateLimit: { total: 2 } });
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  const get = (path, address) => fetch(url + path, { headers: { 'X-Forwarded-For': address } });
  const notReady = await get('/api/ready', '198.51.100.2');
  assert.equal(notReady.status, 503);
  assert.deepEqual(await notReady.json(), { status: 'unavailable' });
  ledger = files;
  const ready = await get('/api/ready?private=fixture', '198.51.100.3');
  assert.equal(ready.status, 200);
  assert.equal(ready.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(ready.headers.get('strict-transport-security'));
  assert.ok(ready.headers.get('content-security-policy'));
  assert.match(ready.headers.get('x-request-id'), /^[a-f\d-]+$/);
  assert.doesNotMatch(JSON.stringify(logs), /fixture|198\.51\.100\.3/);
  const throttled = await get('/api/ready', '198.51.100.4');
  assert.equal(throttled.status, 429);
  assert.ok(Number(throttled.headers.get('retry-after')) > 0);
  assert.equal((await get('/api/health', '198.51.100.4')).status, 200);

  process.env.TRUST_PROXY_CIDRS = '127.0.0.1';
  const behindProxy = createApp(db, { logRequest: () => {}, rateLimit: { total: 1 } }).listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => behindProxy.close(resolve)));
  await once(behindProxy, 'listening');
  const proxyUrl = 'http://127.0.0.1:' + behindProxy.address().port;
  assert.equal((await fetch(proxyUrl + '/api-docs/openapi.json', { headers: { 'X-Forwarded-For': '198.51.100.5' } })).status, 404);
  assert.equal((await fetch(proxyUrl + '/api/ready', { headers: { 'X-Forwarded-For': '198.51.100.6' } })).status, 200);
  assert.equal((await fetch(proxyUrl + '/api/ready', { headers: { 'X-Forwarded-For': '198.51.100.6' } })).status, 429);
});
