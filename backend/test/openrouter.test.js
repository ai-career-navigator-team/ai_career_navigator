import assert from 'node:assert/strict';
import { test } from 'node:test';
import { configuredAiProviders } from '../src/services/ai-providers.js';
import { generateAiJson, resetGeminiStateForTests, setAiProvidersForTests } from '../src/services/ai-service.js';
import { OPENROUTER_DEFAULT_MODEL, OPENROUTER_FALLBACK_MODEL, reserveOpenRouterSpend } from '../src/services/ai-usage.js';
import { accountDailyAiLimit, assessmentAiBudget, reserveDailyAiRequest } from '../src/services/ai-limits.js';
import { localUnlimitedAi } from '../src/services/ai-config.js';
import { openRouterProvider } from '../src/services/openai-compatible.js';

const paidModel = 'fixture/paid-model';
const paidSettings = {
  OPENROUTER_ALLOW_PAID_MODELS: 'true', OPENROUTER_API_KEY: 'mock-key',
  OPENROUTER_MAX_INPUT_COST_MICROS_PER_MILLION: '200000',
  OPENROUTER_MAX_OUTPUT_COST_MICROS_PER_MILLION: '800000',
  OPENROUTER_DAILY_SPEND_LIMIT_MICROS: '100000',
};

function withEnv(t, settings) {
  const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}

test('OpenRouter defaults to the verified model and requests a compatible route', async (t) => {
  const settings = {
    OPENROUTER_API_KEY: 'mock-key',
    OPENROUTER_MODEL: '',
    OPENROUTER_DAILY_REQUEST_LIMIT: '',
    OPENROUTER_FALLBACK_MODEL: '',
    OPENROUTER_ALLOW_PAID_MODELS: 'false',
    OLLAMA_MODEL: 'local-demo',
    AI_PRIMARY_PROVIDER: 'openrouter',
    AI_SECONDARY_PROVIDER: '',
    ARK_API_KEY: 'unused-key',
    ARK_MODEL: 'unused-model',
  };
  const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  const [provider, secondary] = configuredAiProviders();
  assert.equal(secondary.model, OPENROUTER_FALLBACK_MODEL);
  assert.notEqual(provider.cooldownKey, secondary.cooldownKey);
  assert.equal(provider.attemptLimit, 1);
  assert.equal(provider.id, 'openrouter');
  assert.equal(provider.model, OPENROUTER_DEFAULT_MODEL);
  const schema = { type: 'object', properties: { greeting: { type: 'string' } }, required: ['greeting'] };
  const usage = { prompt_tokens: 21, completion_tokens: 17, cost: 0 };
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.href, 'https://openrouter.ai/api/v1/chat/completions');
    assert.equal(options.headers.authorization, 'Bearer mock-key');
    assert.equal(options.redirect, 'error');
    const request = JSON.parse(options.body);
    assert.equal(request.model, OPENROUTER_DEFAULT_MODEL);
    assert.equal(request.max_tokens, 64);
    assert.deepEqual(request.provider, { require_parameters: true, allow_fallbacks: false, max_price: { prompt: 0, completion: 0, request: 0 } });
    assert.deepEqual(request.reasoning, { enabled: false });
    assert.equal(request.response_format.type, 'json_schema');
    assert.deepEqual(request.response_format.json_schema.schema, schema);
    return Response.json({ choices: [{ message: { content: '{"greeting":"你好"}' } }], usage });
  });
  const request = { contents: 'Say hello in Chinese', systemInstruction: 'Return a JSON object', schema, maxOutputTokens: 64 };
  assert.deepEqual(await provider.generate(request), { text: '{"greeting":"你好"}', usage });

  const queries = [];
  const database = {
    async query(sql, values) {
      queries.push({ sql, values });
      return { rowCount: 1 };
    },
  };
  const reservation = await reserveOpenRouterSpend(provider.model, request, database);
  await reservation.settle(usage);
  assert.match(queries[0].sql, /INSERT INTO openrouter_ai_daily_usage/);
  assert.match(queries[0].sql, /request_count < \$5/);
  assert.equal(queries[0].values[4], 50);
  assert.deepEqual(queries[1].values.slice(1), [21, 17, 0]);

  process.env.OPENROUTER_DAILY_REQUEST_LIMIT = '0';
  assert.deepEqual(await generateAiJson({ ...request, cache: false, validate: (value) => value }),
    { status: 'fallback', reason: 'spending_limit' });
  assert.equal(fetchMock.mock.callCount(), 1);
  process.env.OPENROUTER_MODEL = 'deepseek/paid-model';
  process.env.AI_SECONDARY_PROVIDER = 'ark';
  assert.deepEqual(configuredAiProviders().map(({ model }) => model), [OPENROUTER_FALLBACK_MODEL, 'unused-model']);

  process.env.AI_PRIMARY_PROVIDER = 'ollama';
  process.env.AI_SECONDARY_PROVIDER = '';
  assert.deepEqual(configuredAiProviders().map(({ id }) => id), ['ollama']);
});

test('paid routes require explicit ceilings and keep truncated and rejected responses out', async (t) => {
  withEnv(t, paidSettings);
  const provider = openRouterProvider(paidModel);
  const schema = { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] };
  const request = { contents: 'Synthetic fixture', systemInstruction: 'Return JSON', schema, maxOutputTokens: 64 };
  const usage = { prompt_tokens: 120, completion_tokens: 14, cost: 0.00002 };
  let finish = 'stop';
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    const payload = JSON.parse(options.body);
    assert.equal(payload.model, paidModel);
    assert.deepEqual(payload.provider.max_price, { prompt: 0.2, completion: 0.8, request: 0 });
    assert.equal(payload.provider.require_parameters, true);
    assert.equal(payload.provider.allow_fallbacks, false);
    return Response.json({ usage, choices: [{ finish_reason: finish, message: { content: '{"text":"你好"}' } }] });
  });
  assert.deepEqual(await provider.generate(request), { text: '{"text":"你好"}', usage });
  finish = 'length';
  assert.deepEqual(await provider.generate(request), { text: undefined, usage, completionIssue: 'length' });
  finish = 'content_filter';
  await assert.rejects(provider.generate(request), (error) => error.status === 403 && error.usage.cost === usage.cost);
  process.env.OPENROUTER_MAX_OUTPUT_COST_MICROS_PER_MILLION = 'invalid';
  assert.equal(openRouterProvider(paidModel), undefined);
});

test('GPT-4.1 mini uses strict structured output and leaves full validation in the application', async (t) => {
  withEnv(t, { ...paidSettings, OPENROUTER_MAX_INPUT_COST_MICROS_PER_MILLION: '400000',
    OPENROUTER_MAX_OUTPUT_COST_MICROS_PER_MILLION: '1600000' });
  const provider = openRouterProvider('openai/gpt-4.1-mini');
  const schema = { type: 'object', required: ['items'], properties: {
    items: { type: 'array', minItems: 1, maxItems: 2, uniqueItems: true, items: {
      type: 'object', required: ['id'], properties: { id: { type: 'string', enum: ['allowed'] } },
    } },
  } };
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.href, 'https://openrouter.ai/api/v1/chat/completions');
    const payload = JSON.parse(options.body);
    assert.equal(payload.model, 'openai/gpt-4.1-mini');
    assert.equal(Object.hasOwn(payload, 'reasoning'), false);
    assert.deepEqual(payload.provider, { require_parameters: true, allow_fallbacks: false,
      max_price: { prompt: 0.4, completion: 1.6, request: 0 } });
    assert.deepEqual(payload.response_format, { type: 'json_schema', json_schema: {
      name: 'career_navigator_response', strict: true, schema: {
        type: 'object', required: ['items'], additionalProperties: false, properties: {
          items: { type: 'array', minItems: 1, maxItems: 2, items: {
            type: 'object', required: ['id'], additionalProperties: false,
            properties: { id: { type: 'string', enum: ['allowed'] } },
          } },
        },
      },
    } });
    return Response.json({ choices: [{ finish_reason: 'stop', message: {
      content: '{"items":[{"id":"allowed"},{"id":"allowed"}]}',
    } }] });
  });
  try {
    setAiProvidersForTests([{ ...provider, reserveSpend: undefined }]);
    assert.deepEqual(await generateAiJson({ contents: 'Fixture', schema, maxOutputTokens: 64,
      cache: false, maxAttempts: 1, validate: (value) => value }), { status: 'fallback', reason: 'invalid_response' });
    assert.equal(fetchMock.mock.callCount(), 1);
    assert.equal(schema.properties.items.uniqueItems, true);
  } finally {
    resetGeminiStateForTests();
  }
});

test('free and paid models share the request limit and paid spend is reserved and settled', {
  skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1',
}, async (t) => {
  withEnv(t, paidSettings);
  const { default: pool } = await import('../src/db/pool.js');
  const database = await pool.connect();
  const prior = process.env.OPENROUTER_DAILY_REQUEST_LIMIT;
  try {
    await database.query('BEGIN');
    await database.query(
      `INSERT INTO openrouter_ai_daily_usage (usage_date, request_count)
       VALUES ((clock_timestamp() AT TIME ZONE 'UTC')::date, 49)
       ON CONFLICT (usage_date) DO UPDATE SET request_count = 49`,
    );
    process.env.OPENROUTER_DAILY_REQUEST_LIMIT = '50';
    const request = { contents: 'synthetic SQL exercise', maxOutputTokens: 64 };
    assert.deepEqual(await reserveOpenRouterSpend(OPENROUTER_DEFAULT_MODEL, request, database, 4),
      { reason: 'provider_daily_limit' });
    const first = await reserveOpenRouterSpend(OPENROUTER_DEFAULT_MODEL, request, database);
    assert.equal(first.reason, undefined);
    assert.deepEqual(await reserveOpenRouterSpend(OPENROUTER_FALLBACK_MODEL, request, database),
      { reason: 'provider_daily_limit' });

    await first.cancel();
    const fallback = await reserveOpenRouterSpend(OPENROUTER_FALLBACK_MODEL, request, database);
    assert.equal(fallback.reason, undefined);
    await fallback.settle({ prompt_tokens: 15, completion_tokens: 10, cost: 0 });
    assert.deepEqual(await reserveOpenRouterSpend(OPENROUTER_DEFAULT_MODEL, request, database),
      { reason: 'provider_daily_limit' });
    assert.deepEqual(await reserveOpenRouterSpend(paidModel, request, database), { reason: 'provider_daily_limit' });

    await database.query(`UPDATE openrouter_ai_daily_usage SET request_count = 0, accounted_cost_micros = 0
      WHERE usage_date = (clock_timestamp() AT TIME ZONE 'UTC')::date`);
    const paid = await reserveOpenRouterSpend(paidModel, request, database);
    assert.ok(paid.reservedCostMicros > 20n);
    process.env.OPENROUTER_DAILY_SPEND_LIMIT_MICROS = String(paid.reservedCostMicros);
    assert.deepEqual(await reserveOpenRouterSpend(paidModel, request, database), { reason: 'spending_limit' });
    await paid.settle({ prompt_tokens: 100, completion_tokens: 10 });
    assert.deepEqual(await reserveOpenRouterSpend(paidModel, request, database), { reason: 'spending_limit' });
    process.env.OPENROUTER_DAILY_SPEND_LIMIT_MICROS = '100000';
    const billed = await reserveOpenRouterSpend(paidModel, request, database);
    assert.equal(await billed.settle({ cost: 0.00002 }), true);
    await billed.cancel();
    const { rows: [totals] } = await database.query(`SELECT request_count, accounted_cost_micros FROM openrouter_ai_daily_usage
      WHERE usage_date = (clock_timestamp() AT TIME ZONE 'UTC')::date`);
    assert.deepEqual(totals, { request_count: 2, accounted_cost_micros: String(paid.reservedCostMicros + 20n) });
    // The production count stays capped at 50 while actual local bills continue to settle.
    await database.query(`UPDATE openrouter_ai_daily_usage SET request_count = 50
      WHERE usage_date = (clock_timestamp() AT TIME ZONE 'UTC')::date`);
    withEnv(t, { NODE_ENV: 'development', AI_LOCAL_UNLIMITED: 'true', DATABASE_URL: 'postgresql://localhost/test' });
    process.env.OPENROUTER_DAILY_SPEND_LIMIT_MICROS = '1';
    const localModel = 'deepseek/deepseek-v4.1-flash';
    const local = await reserveOpenRouterSpend(localModel, request, database);
    assert.equal(await local.settle({ prompt_tokens: 120, completion_tokens: 40, cost: 0.000025 }), true);
    const { rows: [logged] } = await database.query(`SELECT daily.request_count, daily.accounted_cost_micros,
      attempt.model, attempt.prompt_tokens, attempt.completion_tokens, attempt.actual_cost_micros
      FROM openrouter_ai_attempts attempt JOIN openrouter_ai_daily_usage daily USING (usage_date)
      WHERE attempt.model = $1 ORDER BY attempt.created_at DESC LIMIT 1`, [localModel]);
    assert.deepEqual(logged, { request_count: 50, accounted_cost_micros: String(paid.reservedCostMicros + 45n),
      model: localModel, prompt_tokens: '120', completion_tokens: '40', actual_cost_micros: '25' });
    process.env.AI_LOCAL_UNLIMITED = 'false';
    process.env.OPENROUTER_DAILY_SPEND_LIMIT_MICROS = '100000';
    assert.deepEqual(await reserveOpenRouterSpend(localModel, request, database), { reason: 'provider_daily_limit' });

  } finally {
    if (prior === undefined) delete process.env.OPENROUTER_DAILY_REQUEST_LIMIT;
    else process.env.OPENROUTER_DAILY_REQUEST_LIMIT = prior;
    await database.query('ROLLBACK').finally(() => database.release());
    await pool.end();
  }
});

const localSettings = {
  NODE_ENV: 'development', AI_LOCAL_UNLIMITED: 'true', DATABASE_URL: 'postgresql://127.0.0.1/test',
  AI_ACCOUNT_DAILY_LIMIT: '5', AI_GUEST_STAGE_ATTEMPTS: '0',
  AI_MAX_ATTEMPTS_PER_DAY: '1', AI_MAX_ATTEMPTS_PER_MINUTE: '3', AI_MIN_REQUEST_INTERVAL_MS: '0',
};

test('unlimited mode applies to multiple local accounts and guests, and fails closed outside loopback development', async (t) => {
  withEnv(t, localSettings);
  const calls = [];
  const database = { query(_sql, params) { calls.push(params); return { rows: [] }; } };
  for (const userId of [42, 43]) {
    assert.equal(await reserveDailyAiRequest(database, userId, { reserve: 5 }), true);
    const guest = assessmentAiBudget(database, { userId }, true, 'final');
    assert.equal(guest.maxAttempts, 2);
    assert.equal(await guest.beforeRequest(), true);
  }
  assert.equal(calls.length, 0);
  for (const url of ['postgresql://remote.example/test', 'postgresql://localhost/test?host=remote.example',
    'postgresql://localhost/test?hostaddr=192.0.2.1']) {
    process.env.DATABASE_URL = url;
    assert.equal(localUnlimitedAi(), false);
  }
  process.env.DATABASE_URL = localSettings.DATABASE_URL;
  process.env.NODE_ENV = 'production';
  assert.equal(localUnlimitedAi(), false);
  assert.equal(accountDailyAiLimit(), 5);
  assert.equal(await reserveDailyAiRequest(database, 42, { reserve: 2 }), false);
  assert.deepEqual(calls, [[42, 5, 2]]);
  assert.equal(await assessmentAiBudget(database, { userId: 43 }, true, 'final').beforeRequest(), false);
});

test('local AI skips the daily process limit while keeping coalescing, validation and per-minute pacing', async (t) => {
  withEnv(t, localSettings);
  t.after(resetGeminiStateForTests);
  const log = t.mock.method(console, 'info', () => {});
  const generate = t.mock.fn(async ({ contents }) => ({
    text: contents === 'malformed' ? 'not JSON' : '{"greeting":"你好"}',
    usage: { prompt_tokens: 50, completion_tokens: 12, cost: 0.000015 },
  }));
  setAiProvidersForTests([{ id: 'mock', model: 'test-model', generate }]);
  const request = {
    userId: 42, contents: 'first', schema: { type: 'object', required: ['greeting'], properties: { greeting: { type: 'string' } } },
    maxOutputTokens: 64, maxAttempts: 1, validate: (value) => value,
  };
  const duplicates = await Promise.all([generateAiJson(request), generateAiJson(request)]);
  assert.equal(duplicates[0].status, 'ai');
  assert.deepEqual(duplicates[0], duplicates[1]);
  assert.equal(generate.mock.callCount(), 1);
  assert.equal((await generateAiJson({ ...request, userId: 43 })).status, 'ai');
  assert.deepEqual(await generateAiJson({ ...request, contents: 'malformed' }), { status: 'fallback', reason: 'invalid_response' });
  assert.deepEqual(await generateAiJson({ ...request, contents: 'fourth' }), { status: 'fallback', reason: 'rate_limited' });
  assert.equal(generate.mock.callCount(), 3);
  assert.deepEqual(log.mock.calls[2].arguments[1], {
    provider: 'mock', model: 'test-model', outcome: 'invalid_response',
    prompt_tokens: 50, completion_tokens: 12, provider_reported_cost: 0.000015,
  });
});

test('local mode keeps the paid opt-in even without a daily spend cap', (t) => {
  withEnv(t, { ...localSettings, ...paidSettings, OPENROUTER_DAILY_SPEND_LIMIT_MICROS: '',
    OPENROUTER_MODEL: 'deepseek/deepseek-v4.1-flash', OPENROUTER_FALLBACK_MODEL: 'minimax/minimax-m3.1-flash',
    AI_PRIMARY_PROVIDER: 'openrouter', AI_SECONDARY_PROVIDER: '' });
  assert.deepEqual(configuredAiProviders().map(({ model }) => model), [
    'deepseek/deepseek-v4.1-flash', 'minimax/minimax-m3.1-flash',
  ]);
  process.env.OPENROUTER_ALLOW_PAID_MODELS = 'false';
  assert.deepEqual(configuredAiProviders(), []);
});

test('the DeepSeek route yields to MiniMax on a transient error using the same schema and price ceilings', async (t) => {
  const primary = 'deepseek/deepseek-v4.1-flash';
  const backup = 'minimax/minimax-m3.1-flash';
  withEnv(t, { ...paidSettings, OPENROUTER_MODEL: primary, OPENROUTER_FALLBACK_MODEL: backup,
    AI_PRIMARY_PROVIDER: 'openrouter', AI_SECONDARY_PROVIDER: '', AI_MIN_REQUEST_INTERVAL_MS: '0' });
  t.after(resetGeminiStateForTests);
  const sent = [];
  const schema = { type: 'object', required: ['en', 'zh'],
    properties: { en: { type: 'string' }, zh: { type: 'string' } } };
  t.mock.method(globalThis, 'fetch', async (_url, { body }) => {
    const { model, provider, response_format } = JSON.parse(body);
    sent.push(model);
    assert.equal(provider.require_parameters, true);
    assert.deepEqual(provider.max_price, { prompt: 0.2, completion: 0.8, request: 0 });
    assert.deepEqual(response_format.json_schema.schema, schema);
    return model === primary
      ? new Response(null, { status: 503 })
      : Response.json({ choices: [{ message: { content: '{"en":"Hello","zh":"你好"}' } }] });
  });
  setAiProvidersForTests(configuredAiProviders().map((provider) => ({ ...provider, reserveSpend: async () => ({}) })));
  const result = await generateAiJson({
    contents: 'Bilingual fixture', systemInstruction: 'Return JSON.', maxOutputTokens: 64,
    schema, validate: (value) => value, maxAttempts: 2, includeModel: true,
  });
  assert.deepEqual(sent, [primary, backup]);
  assert.deepEqual(result, { en: 'Hello', zh: '你好', status: 'ai', provider: 'openrouter', model: backup, cached: false });
});

test('a missing OpenRouter model tries another route with one account reservation', async (t) => {
  withEnv(t, { AI_ACCOUNT_DAILY_LIMIT: '20', AI_LOCAL_UNLIMITED: 'false' });
  const { accountAiBudget } = await import('../src/services/ai-limits.js');
  t.after(resetGeminiStateForTests);
  const sent = [];
  const accountReservations = [];
  let providerReservations = 0;
  const database = { async query(_sql, params) {
    accountReservations.push(params);
    return { rows: [{ request_count: 20 }] };
  } };
  function route(model, status) {
    return {
      id: 'openrouter', model, attemptLimit: 1, paid: true,
      async reserveSpend() { providerReservations += 1; return {}; },
      async generate() {
        sent.push(model);
        if (status) throw Object.assign(new Error('Synthetic route error'), { status });
        return '{"en":"Hello"}';
      },
    };
  }
  setAiProvidersForTests([route('missing', 404), route('available')]);
  const result = await generateAiJson({
    userId: 42, contents: 'Fixture', systemInstruction: 'JSON only', maxOutputTokens: 64,
    schema: { type: 'object', required: ['en'], properties: { en: { type: 'string' } } },
    validate: value => value, maxAttempts: 2, beforeRequest: accountAiBudget(database, 42),
  });
  assert.equal(result.status, 'ai');
  assert.deepEqual(sent, ['missing', 'available']);
  assert.deepEqual(accountReservations, [[42, 20, 0]]);
  assert.equal(providerReservations, 2);
});

test('ambiguous paid timeouts do not launch another completion', async (t) => {
  t.after(resetGeminiStateForTests);
  const backup = t.mock.fn(async () => '{"en":"Hello"}');
  setAiProvidersForTests([{
    id: 'openrouter', model: 'paid-primary', paid: true,
    async generate() { throw new DOMException('Synthetic timeout', 'TimeoutError'); },
  }, { id: 'openrouter', model: 'paid-backup', generate: backup }]);
  const result = await generateAiJson({
    userId: 42, contents: 'Fixture', systemInstruction: 'JSON only', maxOutputTokens: 64,
    schema: { type: 'object', required: ['en'], properties: { en: { type: 'string' } } },
    validate: value => value, maxAttempts: 2,
  });
  assert.deepEqual(result, { status: 'fallback', reason: 'timeout' });
  assert.equal(backup.mock.callCount(), 0);
});

test('private concurrent duplicates share a request but never reuse its completed result', async (t) => {
  withEnv(t, { AI_MIN_REQUEST_INTERVAL_MS: '0' });
  t.after(resetGeminiStateForTests);
  const generate = t.mock.fn(async () => '{"en":"Hello"}');
  setAiProvidersForTests([{ id: 'openrouter', generate }]);
  const request = {
    userId: 42, contents: 'Fixture', systemInstruction: 'JSON only', maxOutputTokens: 64,
    schema: { type: 'object', required: ['en'], properties: { en: { type: 'string' } } },
    validate: value => value, maxAttempts: 1, cache: false, dedupe: true,
  };
  await Promise.all([generateAiJson(request), generateAiJson(request)]);
  assert.equal(generate.mock.callCount(), 1);
  await generateAiJson(request);
  assert.equal(generate.mock.callCount(), 2);
});
