import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';
import pool from '../src/db/pool.js';
import { geminiProvider } from '../src/services/ai-providers.js';
import { generateAiJson, setAiProvidersForTests } from '../src/services/ai-service.js';
import { alignRecommendationScores } from '../src/services/assessment-ranking.js';
import {
  addEnrichment,
  enrichRecommendations,
  GEMINI_DEFAULT_MODEL,
  resetGeminiStateForTests,
  setGeminiClientForTests,
} from '../src/services/gemini.js';
import { isolateAiQuotaTables } from './fixtures/ai-quota-tables.js';

const context = {
  answers: [{ question_id: 'q1', option_id: 'q1-analytical' }],
  traitScores: { analytics: 100, creativity: 10 },
  recommendations: {
    directions: [{ name: 'Technology & AI', match_percent: 100, score_basis: 'relative_to_top_direction' }],
    specializations: [],
    professions: [
      { slug: 'data-analyst', title: 'Data Analyst', match_percent: 100, score_basis: 'relative_to_top_profession' },
      { slug: 'ux-designer', title: 'UX Designer', match_percent: 80, score_basis: 'relative_to_top_profession' },
    ],
  },
};

const validResponse = {
  overview: 'Your evidence-first approach fits analytical roles.',
  strengths: ['q1'],
  skills_to_develop: ['SQL practice', 'Communicating uncertainty'],
  roadmap: [
    { phase: 'Explore', action: 'Complete a small data exercise.', outcome: 'A short analysis.' },
    { phase: 'Practise', action: 'Build a dashboard from public data.', outcome: 'A portfolio example.' },
    { phase: 'Validate', action: 'Ask an analyst to review the project.', outcome: 'Specific improvement feedback.' },
  ],
  profession_explanations: [
    { slug: 'data-analyst', explanation: 'Your interest in evidence aligns with this role.' },
    { slug: 'ux-designer', explanation: 'Your secondary interest in users leaves this adjacent option open.' },
  ],
};

afterEach(() => {
  resetGeminiStateForTests();
});
after(() => pool.end());

test('Gemini ranking uses JSON mode after the structured request would exceed the decoder state limit', async (t) => {
  const vars = ['NODE_ENV', 'GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_HTTP_PROXY',
    'GEMINI_DAILY_REQUEST_LIMIT', 'GEMINI_DAILY_PRIORITY_RESERVE'];
  const previous = new Map(vars.map((name) => [name, process.env[name]]));
  t.after(() => {
    for (const [name, value] of previous) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  process.env.NODE_ENV = 'development';
  process.env.GEMINI_API_KEY = 'synthetic-do-not-log-key';
  process.env.GEMINI_DAILY_REQUEST_LIMIT = '1';
  process.env.GEMINI_DAILY_PRIORITY_RESERVE = '0';
  delete process.env.GEMINI_MODEL;
  delete process.env.GEMINI_HTTP_PROXY;
  const answer = 'Synthetic assessment answer';
  const schema = { type: 'object', properties: {
    answers: { type: 'array', maxItems: 25, items: { type: 'string', enum: ['q1', 'q2'] }, uniqueItems: true },
  }, required: ['answers'] };
  const fetchMock = t.mock.method(globalThis, 'fetch', async (input, init) => {
    assert.equal(String(input), 'https://generativelanguage.googleapis.com/v1/models/gemini-3.1-flash-lite:generateContent');
    assert.equal(init.method, 'POST');
    const body = JSON.parse(init.body);
    assert.deepEqual(body.contents, [{ role: 'user', parts: [{ text: answer }] }]);
    assert.deepEqual(body.systemInstruction.parts, [{ text: 'Return JSON.' }]);
    const { responseJsonSchema, ...generationConfig } = body.generationConfig;
    assert.deepEqual(generationConfig, { temperature: 0.2, maxOutputTokens: 3800,
      responseMimeType: 'application/json' });
    if (!responseJsonSchema) return Response.json({ modelVersion: 'gemini-fixture-version',
      candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"answers":["q1"]}' }] } }] });
    assert.deepEqual(responseJsonSchema, { ...schema, properties: {
      answers: { type: 'array', maxItems: 25, items: { type: 'string', enum: ['q1', 'q2'] } },
    } });
    return Response.json({ error: {
      code: 400, status: 'INVALID_ARGUMENT',
      message: 'The specified schema produces a constraint that has too many states for serving.',
    } }, { status: 400 });
  });
  const request = { contents: answer, systemInstruction: 'Return JSON.', schema, maxOutputTokens: 3800 };
  const provider = geminiProvider();
  const database = process.env.RUN_SKILLS_POSTGRES_TEST === '1' ? await isolateAiQuotaTables(t) : null;
  const reserve = database ? null : t.mock.method(provider, 'reserveSpend', async () => ({}));
  await assert.rejects(provider.generate({ ...request, timeoutMs: 15000 }), { status: 400 });
  setAiProvidersForTests([provider]);
  assert.deepEqual(await generateAiJson({ ...request, careerRanking: true, includeModel: true,
    maxAttempts: 1, cache: false, validate: (value) => value }), { answers: ['q1'], status: 'ai',
    provider: 'gemini', model: 'gemini-fixture-version', cached: false });
  assert.equal(fetchMock.mock.callCount(), 2);
  assert.equal(schema.properties.answers.uniqueItems, true);
  if (database) {
    const { rows } = await database.query('SELECT provider, request_count FROM ai_provider_daily_requests');
    assert.deepEqual(rows, [{ provider: 'gemini', request_count: 1 }]);
  } else {
    assert.equal(reserve.mock.callCount(), 1);
  }
});

test('Gemini wire compatibility preserves local constraints and reports the returned model', async () => {
  const schema = { type: 'object', required: ['ids'], properties: {
    ids: { type: 'array', minItems: 1, uniqueItems: true,
      items: { type: 'string', minLength: 1, maxLength: 3 } },
  } };
  let expected = ['a', 'a'];
  const client = { models: { async generateContent({ config }) {
    assert.deepEqual(config.responseJsonSchema.properties.ids,
      { type: 'array', minItems: 1, items: { type: 'string' } });
    return { text: JSON.stringify({ ids: expected }), modelVersion: 'gemini-fixture-version' };
  } } };
  const options = { contents: 'Fixture', systemInstruction: 'Return JSON.', schema, maxOutputTokens: 64,
    maxAttempts: 1, cache: false, waitForSlot: true, includeModel: true, validate: (value) => value };
  setAiProvidersForTests([geminiProvider(client)]);
  assert.deepEqual(await generateAiJson(options), { status: 'fallback', reason: 'invalid_response' });
  resetGeminiStateForTests();
  setAiProvidersForTests([geminiProvider(client)]);
  expected = ['longer'];
  assert.deepEqual(await generateAiJson(options), { status: 'fallback', reason: 'invalid_response' });
  resetGeminiStateForTests();
  setAiProvidersForTests([geminiProvider(client)]);
  expected = ['a', 'b'];
  assert.deepEqual(await generateAiJson(options), { ids: expected, status: 'ai', provider: 'gemini',
    model: 'gemini-fixture-version', cached: false });
});

test('provider HTTP 400 uses a configured backup without repeating the rejected request', async (t) => {
  const generate = t.mock.fn(async () => { throw Object.assign(new Error('Rejected fixture'), { status: 400 }); });
  const primary = { id: 'gemini', generate };
  const backup = { id: 'backup', generate: async () => ({ text: '{"ok":true}' }) };
  const options = { contents: 'Fixture', schema: { type: 'object', properties: { ok: { type: 'boolean' } },
    required: ['ok'] }, maxOutputTokens: 32, cache: false, maxAttempts: 2, validate: (value) => value };
  setAiProvidersForTests([primary, backup]);
  assert.equal((await generateAiJson(options)).provider, 'backup');
  assert.equal(generate.mock.callCount(), 1);
  resetGeminiStateForTests();
  setAiProvidersForTests([primary]);
  assert.deepEqual(await generateAiJson(options), { status: 'fallback', reason: 'provider_request_rejected' });
  assert.equal(generate.mock.callCount(), 2);
});

test('Gemini enrichment keeps deterministic ordering and caps the displayed match', async () => {
  let request;
  setGeminiClientForTests({
    models: {
      async generateContent(value) {
        request = value;
        return { text: JSON.stringify(validResponse) };
      },
    },
  });

  const enriched = await enrichRecommendations(context);
  const result = addEnrichment(context.recommendations, enriched);

  assert.equal(request.model, GEMINI_DEFAULT_MODEL);
  assert.equal(request.config.maxOutputTokens, 600);
  assert.equal(request.config.responseMimeType, 'application/json');
  assert.equal(request.config.httpOptions.timeout, 15000);
  assert.equal(request.config.httpOptions.retryOptions.attempts, 1);
  assert.equal(enriched.status, 'ai');
  assert.deepEqual(result.professions.map((role) => role.slug), ['data-analyst', 'ux-designer']);
  assert.deepEqual(result.professions.map((role) => role.match_percent), [95, 80]);
  assert.equal(result.professions[0].ai_explanation, validResponse.profession_explanations[0].explanation);
  assert.equal(result.personalization.roadmap.length, 3);
  assert.match(result.personalization.strengths[0], /^You selected “Finding patterns/);
});

test('older AI results keep the ranked order and align the displayed scores to it', () => {
  const result = {
    personalization: { ranking_source: 'ai' },
    professions: [
      { slug: 'software-engineer', match_percent: 100 },
      { slug: 'qa-automation-engineer', match_percent: 79 },
      { slug: 'data-scientist', match_percent: 93 },
    ],
    directions: [{ profession_slug: 'data-scientist', match_percent: 93 }],
    specializations: [{ profession_slug: 'software-engineer', match_percent: 100 }],
  };
  const aligned = alignRecommendationScores(result);
  assert.deepEqual(aligned.professions.map(({ slug }) => slug), result.professions.map(({ slug }) => slug));
  assert.deepEqual(aligned.professions.map(({ match_percent }) => match_percent), [95, 79, 79]);
  assert.equal(aligned.directions[0].match_percent, 79);
  assert.equal(aligned.specializations[0].match_percent, 95);
  assert.equal(result.professions[0].match_percent, 100);
  assert.deepEqual(alignRecommendationScores(aligned), aligned);
});

test('unsupported claims in an overview or role explanation do not discard a grounded roadmap', async () => {
  setGeminiClientForTests({
    models: { async generateContent() {
      return { text: JSON.stringify({ ...validResponse, strengths: ['certified engineer', 'q1'] }) };
    } },
  });
  assert.equal((await enrichRecommendations(context)).strengths.length, 1);

  resetGeminiStateForTests();
  setGeminiClientForTests({
    models: { async generateContent() {
      return { text: JSON.stringify({
        ...validResponse,
        overview: 'You are a certified architect.',
        profession_explanations: [
          { slug: 'data-analyst', explanation: 'You are a qualified statistician.' },
          validResponse.profession_explanations[1],
        ],
      }) };
    } },
  });
  const result = await enrichRecommendations({ ...context, maxAttempts: 1 });
  assert.equal(result.status, 'ai');
  assert.equal(result.overview, 'The roadmap draws on your answers, interests, and career goals.');
  assert.deepEqual(result.filtered_fields, { overview: true, profession_explanations: 1 });
  assert.equal(result.profession_explanations['data-analyst'], undefined);
  assert.deepEqual(result.roadmap, validResponse.roadmap);
});

test('Simplified Chinese guidance filters inferred ability and preserves attributed strengths', async () => {
  setGeminiClientForTests({
    models: { async generateContent() {
      return { text: JSON.stringify({
        ...validResponse,
        strengths: ['skill-0'],
        profession_explanations: [{
          slug: 'data-analyst',
          explanation: '该职业与你在志愿服务中展现的倾听与沟通能力相契合。',
        }],
      }) };
    } },
  });
  const result = await enrichRecommendations({
    ...context, language: 'zh-CN', userContext: { profile: { skills: ['活动组织'] } },
  });
  assert.equal(result.status, 'ai');
  assert.deepEqual(result.strengths, ['你自述过 “活动组织”']);
  assert.equal(result.filtered_fields.profession_explanations, 1);
});

test('Gemini fallback works when no API key is configured', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const result = await enrichRecommendations(context);
    assert.deepEqual(result, { status: 'fallback', reason: 'not_configured' });
    assert.equal(addEnrichment(context.recommendations, result).personalization.status, 'fallback');
  } finally {
    if (previousKey !== undefined) process.env.GEMINI_API_KEY = previousKey;
  }
});

test('Gemini quota errors return fallback and invalid slugs are rejected', async () => {
  setGeminiClientForTests({
    models: {
      async generateContent() {
        const error = new Error('rate limited');
        error.status = 429;
        throw error;
      },
    },
  });
  assert.equal((await enrichRecommendations(context)).reason, 'quota_exceeded');

  resetGeminiStateForTests();
  setGeminiClientForTests({
    models: {
      async generateContent() {
        return {
          text: JSON.stringify({
            ...validResponse,
            profession_explanations: [{ slug: 'invented-role', explanation: 'Not in catalog.' }],
          }),
        };
      },
    },
  });
  assert.equal((await enrichRecommendations(context)).reason, 'invalid_response');
});

test('Gemini retries transient failures with bounded backoff', async () => {
  let calls = 0;
  setGeminiClientForTests({
    models: {
      async generateContent() {
        calls += 1;
        if (calls < 3) {
          const error = new Error('temporary capacity');
          error.status = 503;
          throw error;
        }
        return { text: JSON.stringify(validResponse) };
      },
    },
  });

  const result = await enrichRecommendations(context);
  assert.equal(result.status, 'ai');
  assert.equal(calls, 3);
});

test('Gemini classifies exhausted service and network failures for fallback', async () => {
  setGeminiClientForTests({
    models: {
      async generateContent() {
        const error = new Error('temporary capacity');
        error.status = 503;
        throw error;
      },
    },
  });
  assert.equal((await enrichRecommendations(context)).reason, 'service_unavailable');

  resetGeminiStateForTests();
  setGeminiClientForTests({
    models: {
      async generateContent() {
        throw new TypeError('fetch failed');
      },
    },
  });
  assert.equal((await enrichRecommendations(context)).reason, 'network_error');
});

test('Gemini caches duplicate profiles and applies request frequency limits', async () => {
  let calls = 0;
  setGeminiClientForTests({
    models: {
      async generateContent() {
        calls += 1;
        return { text: JSON.stringify(validResponse) };
      },
    },
  });

  assert.equal((await enrichRecommendations(context)).status, 'ai');
  assert.equal((await enrichRecommendations(context)).cached, true);
  assert.equal(calls, 1);

  const different = structuredClone(context);
  different.answers[0].note = 'different profile';
  assert.equal((await enrichRecommendations(different)).reason, 'rate_limited');
  assert.equal(calls, 1);
});

test('Gemini coalesces concurrent requests for the same assessment', async () => {
  let calls = 0;
  let resolveResponse;
  let notifyStarted;
  const started = new Promise((resolve) => { notifyStarted = resolve; });
  setGeminiClientForTests({
    models: {
      generateContent() {
        calls += 1;
        notifyStarted();
        return new Promise((resolve) => {
          resolveResponse = () => resolve({ text: JSON.stringify(validResponse) });
        });
      },
    },
  });

  const first = enrichRecommendations(context);
  const second = enrichRecommendations(context);
  await started;
  assert.equal(calls, 1);

  resolveResponse();
  const [firstResult, secondResult] = await Promise.all([first, second]);
  assert.equal(firstResult.status, 'ai');
  assert.equal(secondResult.status, 'ai');
  assert.deepEqual(firstResult, secondResult);
});

test('Gemini rejects a valid-looking JSON object if generation was truncated', async () => {
  setGeminiClientForTests({ models: { generateContent() {
    return { text: JSON.stringify(validResponse), candidates: [{ finishReason: 'MAX_TOKENS' }] };
  } } });
  assert.equal((await enrichRecommendations({ ...context, maxAttempts: 1 })).reason, 'invalid_response');
});

test('daily allowance is reserved only for uncached model requests', async () => {
  let reservations = 0;
  let calls = 0;
  setGeminiClientForTests({
    models: {
      async generateContent() {
        calls += 1;
        return { text: JSON.stringify(validResponse) };
      },
    },
  });

  const request = { ...context, beforeRequest: async () => { reservations += 1; return true; } };
  assert.equal((await enrichRecommendations(request)).status, 'ai');
  assert.equal((await enrichRecommendations(request)).cached, true);
  assert.equal(reservations, 1);
  assert.equal(calls, 1);

  resetGeminiStateForTests();
  setGeminiClientForTests({ models: { async generateContent() { calls += 1; return { text: JSON.stringify(validResponse) }; } } });
  const limited = await enrichRecommendations({ ...context, beforeRequest: async () => false });
  assert.equal(limited.reason, 'daily_limit');
  assert.equal(calls, 1);
});

test('concurrent quota checks coalesce and process-limited requests leave daily usage alone', async () => {
  let reservations = 0;
  let allowRequest;
  let calls = 0;
  setGeminiClientForTests({
    models: {
      async generateContent() {
        calls += 1;
        return { text: JSON.stringify(validResponse) };
      },
    },
  });
  const request = {
    ...context,
    userId: 1,
    beforeRequest() {
      reservations += 1;
      return new Promise((resolve) => { allowRequest = resolve; });
    },
  };
  const first = enrichRecommendations(request);
  const second = enrichRecommendations(request);
  assert.equal((await enrichRecommendations({ ...request, userId: 2 })).reason, 'rate_limited');
  assert.equal(reservations, 1);
  allowRequest(true);
  assert.deepEqual(await first, await second);
  assert.equal(calls, 1);
});

test('the rolling process quota includes retries', async (t) => {
  let now = Date.now();
  let calls = 0;
  t.mock.method(Date, 'now', () => now);
  setGeminiClientForTests({
    models: {
      async generateContent() {
        calls += 1;
        throw Object.assign(new Error('temporary capacity'), { status: 503 });
      },
    },
  });

  for (let userId = 1; userId <= 5; userId += 1) {
    const result = await enrichRecommendations({ ...context, userId });
    assert.equal(result.reason, userId < 4 ? 'service_unavailable' : 'rate_limited');
    now += 3_100;
  }
  assert.equal(calls, 10);
});
