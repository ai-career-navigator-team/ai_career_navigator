import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import pool from '../src/db/pool.js';
import { configuredAiProviders } from '../src/services/ai-providers.js';
import { accountAiBudget } from '../src/services/ai-limits.js';
import { reserveProviderRequest } from '../src/services/provider-quota.js';
import { reserveGroqTokens } from '../src/services/groq-budget.js';
import { generateAiJson, resetGeminiStateForTests, setAiProvidersForTests } from '../src/services/ai-service.js';
import { isolateAiQuotaTables } from './fixtures/ai-quota-tables.js';

after(() => pool.end());

const failoverRequest = {
  contents: 'Return a greeting.',
  systemInstruction: 'Return JSON.',
  schema: { type: 'object', properties: { reply: { type: 'string' } }, required: ['reply'] },
  maxOutputTokens: 100,
  maxAttempts: 2,
  cache: false,
  validate: (value) => value,
};

function configureFailover(t) {
  const values = {
    NODE_ENV: 'production',
    GROQ_API_KEY: 'synthetic-groq-test-value',
    GEMINI_API_KEY: 'synthetic-gemini-test-value',
    AI_PRIMARY_PROVIDER: 'groq',
    AI_SECONDARY_PROVIDER: 'gemini',
    AI_MIN_REQUEST_INTERVAL_MS: '0',
    GEMINI_HTTP_PROXY: undefined,
    GEMINI_MODEL: undefined,
    GOOGLE_GENAI_USE_VERTEXAI: undefined,
    GOOGLE_GENAI_USE_ENTERPRISE: undefined,
    GOOGLE_GEMINI_BASE_URL: undefined,
  };
  for (const [key, value] of Object.entries(values)) {
    const previous = process.env[key];
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  t.after(resetGeminiStateForTests);
}

function mockFailoverHttp(t, groqResponse) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input);
    if (url.hostname === 'api.groq.com') {
      calls.push('groq');
      return groqResponse();
    }
    assert.equal(url.hostname, 'generativelanguage.googleapis.com');
    calls.push('gemini');
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"reply":"hello"}' }] } }] });
  });
  return calls;
}

function groqError(status, error) {
  return () => Response.json({ error }, { status });
}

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

test('Groq access errors can use Gemini while refusals and unclassified forbidden responses stop', async (t) => {
  configureFailover(t);
  const cases = [
    { name: '401 authentication', response: groqError(401, {}), backup: true },
    { name: '402 billing', response: groqError(402, {}), backup: true },
    { name: '403 documented model permission denial', response: groqError(403, { code: 'model_permission_blocked' }), backup: true },
    { name: '403 structured permission denial', response: groqError(403, { type: 'permission_denied' }), backup: true },
    { name: '403 unclassified', response: groqError(403, { message: 'Permission denied' }) },
    { name: '403 non-JSON', response: () => new Response('Forbidden', { status: 403 }) },
    { name: '403 safety code', response: groqError(403, { code: 'content_policy_violation' }) },
    { name: 'permission code with safety type', response: groqError(403, { code: 'model_permission_blocked', type: 'safety' }) },
    { name: '400 prompt blocked', response: groqError(400, { code: 'prompt_blocked' }) },
    { name: '400 explicit safety message', response: groqError(400, { message: 'The request violates our content policy.' }) },
    { name: '401 explicit safety code', response: groqError(401, { code: 'content_filter_error' }) },
    { name: 'completion content filter', response: () => Response.json({ choices: [{ finish_reason: 'content_filter' }] }) },
    { name: 'completion refusal', response: () => Response.json({ choices: [{ message: { refusal: 'refused' } }] }) },
    { name: '401 with one permitted attempt', response: groqError(401, {}), maxAttempts: 1, reason: 'provider_authentication' },
  ];
  for (const { name, response, backup, maxAttempts = 2, reason = 'unavailable' } of cases) {
    await t.test(name, async (caseTest) => {
      resetGeminiStateForTests();
      const [groq, gemini] = configuredAiProviders();
      const groqReservation = caseTest.mock.method(groq, 'reserveSpend', async () => ({}));
      const geminiReservation = caseTest.mock.method(gemini, 'reserveSpend', async () => ({}));
      setAiProvidersForTests([groq, gemini]);
      const calls = mockFailoverHttp(caseTest, response);
      const result = await generateAiJson({ ...failoverRequest, maxAttempts });
      assert.deepEqual(result, backup
        ? { reply: 'hello', status: 'ai', provider: 'gemini', cached: false }
        : { status: 'fallback', reason });
      assert.deepEqual(calls, backup ? ['groq', 'gemini'] : ['groq']);
      assert.equal(groqReservation.mock.callCount(), 1);
      assert.equal(geminiReservation.mock.callCount(), backup ? 1 : 0);
    });
  }
});

test('Groq-to-Gemini failover records one account action and one request per dispatched provider', {
  skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1',
}, async (t) => {
  configureFailover(t);
  for (const [key, value] of Object.entries({
    AI_ACCOUNT_DAILY_LIMIT: '1', GROQ_DAILY_REQUEST_LIMIT: '2', GROQ_DAILY_PRIORITY_RESERVE: '0',
    GEMINI_DAILY_REQUEST_LIMIT: '1', GEMINI_DAILY_PRIORITY_RESERVE: '0',
  })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
  const database = await isolateAiQuotaTables(t, { includeAccountBudget: true });
  const { rows: [{ id: userId }] } = await database.query('INSERT INTO users (is_guest) VALUES (false) RETURNING id');
  const calls = mockFailoverHttp(t, groqError(401, {}));
  const accountAction = () => generateAiJson({ ...failoverRequest, userId, beforeRequest: accountAiBudget(database, userId) });
  assert.equal((await accountAction()).provider, 'gemini');
  assert.deepEqual(await accountAction(), { status: 'fallback', reason: 'daily_limit' });
  assert.deepEqual(calls, ['groq', 'gemini']);
  const { rows: providers } = await database.query(
    'SELECT provider, request_count FROM ai_provider_daily_requests ORDER BY provider',
  );
  assert.deepEqual(providers, [{ provider: 'gemini', request_count: 1 }, { provider: 'groq', request_count: 1 }]);
  const { rows: account } = await database.query('SELECT request_count FROM ai_usage_daily WHERE user_id = $1', [userId]);
  assert.deepEqual(account, [{ request_count: 1 }]);
  const { rowCount: tokenReservations } = await database.query('SELECT id FROM groq_token_reservations');
  assert.equal(tokenReservations, 1);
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
