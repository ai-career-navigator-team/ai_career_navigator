import assert from 'node:assert/strict';
import { rootCertificates } from 'node:tls';
import test from 'node:test';
import pg from 'pg';
import { databaseOptions, verifyProductionDatabase } from '../src/db/production-readiness.js';

const url = 'postgresql://fixture@pooler.example.test:5432/postgres?sslmode=verify-full';

test('pg keeps the inline CA and verifies the server certificate and hostname', () => {
  const ca = rootCertificates[0];
  const options = databaseOptions({ DATABASE_URL: url, DATABASE_SSL_CA: ca });
  const { ssl, host } = new pg.Client(options).connectionParameters;
  assert.equal(host, 'pooler.example.test');
  assert.deepEqual(ssl, { ca, rejectUnauthorized: true });
  assert.deepEqual(databaseOptions({ DATABASE_URL: url }), { connectionString: url });
  for (const suffix of ['&sslrootcert=%2Fetc%2Fsecrets%2Fsupabase-ca.crt', '&ssl=false', '&sslmode=no-verify']) {
    assert.throws(() => databaseOptions({ DATABASE_URL: url + suffix, DATABASE_SSL_CA: ca }), /without other/);
  }
  assert.throws(() => databaseOptions({ DATABASE_URL: url, DATABASE_SSL_CA: 'invalid' }), /PEM/);
});

test('startup distinguishes missing tables from sanitized connectivity failures', async () => {
  await verifyProductionDatabase({ query: async () => ({ rows: [{ ready: true }] }) });
  await assert.rejects(verifyProductionDatabase({ query: async () => ({ rows: [{ ready: false }] }) }), /027 and 028 are not visible/);
  for (const [code, expected] of [
    ['ENOENT', /TLS file unavailable/], ['28P01', /rejected authentication/],
    ['ECONNREFUSED', /connection failed/], ['ERR_TLS_CERT_ALTNAME_INVALID', /certificate verification failed/],
    ['unknown', /readiness query failed/],
  ]) {
    const error = Object.assign(new Error('sensitive fixture message'), { code });
    await assert.rejects(verifyProductionDatabase({ query: async () => { throw error; } }), failure => {
      assert.match(failure.message, expected);
      assert.doesNotMatch(failure.stack, /sensitive fixture message/);
      return true;
    });
  }
});
