import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import pool from '../src/db/pool.js';
import { configuredAiProviders } from '../src/services/ai-providers.js';
import { reserveProviderRequest } from '../src/services/provider-quota.js';
import { reserveGroqTokens } from '../src/services/groq-budget.js';
import { generateAiJson, resetGeminiStateForTests, setAiProvidersForTests } from '../src/services/ai-service.js';

after(() => pool.end());

test('Groq is the default and uses the existing JSON validation and backup path', async (t) => {
  const values = { NODE_ENV: 'development', GROQ_API_KEY: 'synthetic-key', AI_MIN_REQUEST_INTERVAL_MS: '0',
    AI_PRIMARY_PROVIDER: undefined, AI_SECONDARY_PROVIDER: undefined };
  for (const [key, value] of Object.entries(values)) {
    const original = process.env[key];
    t.after(() => {
      if (original === undefined) delete process.env[key];
      else process.env[key] = original;
    });
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  t.after(resetGeminiStateForTests);
  const [groq] = configuredAiProviders();
  assert.equal(groq.id, 'groq');
  const reserve = t.mock.method(groq, 'reserveSpend', async () => ({}));
  let content = '{"en":"Hello","zh":"你好"}';
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.href, 'https://api.groq.com/openai/v1/chat/completions');
    const body = JSON.parse(options.body);
    assert.equal(body.model, 'openai/gpt-oss-20b');
    assert.deepEqual(body.response_format, { type: 'json_object' });
    assert.equal(body.max_completion_tokens, 256);
    assert.match(body.messages[0].content, /"required":\["en","zh"\]/);
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content } }] });
  });
  const request = { contents: 'Return a bilingual greeting.', systemInstruction: 'Return JSON.',
    schema: { type: 'object', properties: { en: { type: 'string' }, zh: { type: 'string' } },
      required: ['en', 'zh'] },
    maxOutputTokens: 256, includeModel: true, cache: false, maxAttempts: 2, validate: value => value };
  const backup = { id: 'gemini', async generate() { return { text: '{"en":"Hello","zh":"你好"}' }; } };
  setAiProvidersForTests([groq, backup]);
  assert.deepEqual(await generateAiJson(request), { en: 'Hello', zh: '你好',
    status: 'ai', provider: 'groq', model: 'openai/gpt-oss-20b', cached: false });
  content = '{"en":"Hello"}';
  assert.equal((await generateAiJson(request)).provider, 'gemini');
  reserve.mock.mockImplementation(async () => ({ reason: 'provider_token_limit' }));
  assert.equal((await generateAiJson(request)).provider, 'gemini');
  assert.equal(fetchMock.mock.callCount(), 2);
});

test('PostgreSQL serializes Groq token reservations and expires old holds', {
  skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1',
}, async (t) => {
  const scope = randomUUID();
  t.after(() => pool.query('DELETE FROM groq_token_reservations WHERE account_scope = $1', [scope]));
  const payload = { messages: [{ content: 'English 中文' }], max_completion_tokens: 4100 };
  const reservations = await Promise.all([reserveGroqTokens(scope, payload), reserveGroqTokens(scope, payload)]);
  assert.equal(reservations.filter(item => item.reason === 'provider_token_limit').length, 1);
  await pool.query("UPDATE groq_token_reservations SET reserved_at = clock_timestamp() - interval '66 seconds' WHERE account_scope = $1", [scope]);
  const reservation = await reserveGroqTokens(scope, payload);
  assert.equal(typeof reservation.cancel, 'function');
  await reservation.cancel();
  assert.equal((await pool.query('SELECT tokens FROM groq_token_reservations WHERE account_scope = $1', [scope])).rowCount, 0);
});

test('shared daily quotas reserve priority slots and count attempts independently per provider', {
  skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1',
}, async (t) => {
  const values = { GROQ_DAILY_REQUEST_LIMIT: '3', GROQ_DAILY_PRIORITY_RESERVE: '1',
    GEMINI_DAILY_REQUEST_LIMIT: '1', GEMINI_DAILY_PRIORITY_RESERVE: '0' };
  const old = Object.fromEntries(Object.keys(values).map(name => [name, process.env[name]]));
  Object.assign(process.env, values);
  t.after(() => {
    for (const [name, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  const database = await pool.connect();
  try {
    await database.query('BEGIN');
    await database.query('DELETE FROM ai_provider_daily_requests');
    const requests = await Promise.all(Array.from({ length: 4 }, () =>
      reserveProviderRequest('groq', false, database)));
    assert.equal(requests.filter(({ cancel }) => cancel).length, 2);
    assert.deepEqual(await reserveProviderRequest('groq', false, database), { reason: 'provider_daily_limit' });
    const priority = await reserveProviderRequest('groq', true, database);
    assert.equal(typeof priority.cancel, 'function');
    assert.deepEqual(await reserveProviderRequest('groq', true, database), { reason: 'provider_daily_limit' });

    const rejectedBeforeDispatch = requests.find(({ cancel }) => cancel);
    await rejectedBeforeDispatch.cancel();
    await rejectedBeforeDispatch.cancel();
    assert.equal(typeof (await reserveProviderRequest('groq', true, database)).cancel, 'function');
    assert.deepEqual(await reserveProviderRequest('groq', true, database), { reason: 'provider_daily_limit' });
    assert.equal(typeof (await reserveProviderRequest('gemini', false, database)).cancel, 'function');
    assert.deepEqual(await reserveProviderRequest('gemini', true, database), { reason: 'provider_daily_limit' });
  } finally {
    await database.query('ROLLBACK').finally(() => database.release());
  }
});
