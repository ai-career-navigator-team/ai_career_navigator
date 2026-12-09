import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, test } from 'node:test';
import { createApp } from '../src/app.js';
import pool from '../src/db/pool.js';
import { resetGeminiStateForTests } from '../src/services/ai-service.js';
import { createAccessToken } from '../src/services/auth.js';

after(() => pool.end());

test('OpenCode DeepSeek works through the four backend APIs', {
  skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1', timeout: 20_000,
}, async (t) => {
  const settings = {
    NODE_ENV: 'development', AI_PRIMARY_PROVIDER: 'opencode', AI_SECONDARY_PROVIDER: 'gemini',
    AI_LOCAL_UNLIMITED: 'false', AI_MIN_REQUEST_INTERVAL_MS: '0', AI_ACCOUNT_DAILY_LIMIT: '30',
    OPENCODE_API_KEY: 'synthetic-opencode-key', OPENCODE_MODEL: 'deepseek-v4.1-flash',
    OPENCODE_BASE_URL: 'https://opencode.ai/inference/go/openai/v1', OPENCODE_ALLOW_PAID_MODELS: 'true',
    OPENCODE_MAX_INPUT_COST_MICROS_PER_MILLION: '150000', OPENCODE_MAX_OUTPUT_COST_MICROS_PER_MILLION: '600000',
    OPENCODE_DAILY_SPEND_LIMIT_MICROS: '100000', OPENCODE_DAILY_REQUEST_LIMIT: '20',
    GROQ_API_KEY: 'synthetic-groq-key',
  };
  const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    resetGeminiStateForTests();
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  const database = await pool.connect();
  await database.query('BEGIN');
  t.after(async () => { await database.query('ROLLBACK'); database.release(); });
  await database.query('CREATE TEMP TABLE opencode_ai_daily_usage (LIKE public.opencode_ai_daily_usage INCLUDING ALL)');
  await database.query('CREATE TEMP TABLE opencode_ai_attempts (LIKE public.opencode_ai_attempts INCLUDING ALL)');
  const groqDatabase = await pool.connect();
  t.after(() => groqDatabase.release(true));
  await groqDatabase.query('CREATE TEMP TABLE groq_token_reservations (LIKE public.groq_token_reservations INCLUDING ALL)');
  await groqDatabase.query('CREATE TEMP TABLE ai_provider_daily_requests (LIKE public.ai_provider_daily_requests INCLUDING ALL)');
  t.mock.method(pool, 'query', database.query.bind(database));
  t.mock.method(pool, 'connect', async () => ({ query: groqDatabase.query.bind(groqDatabase), release() {} }));

  const { rows: [user] } = await database.query('INSERT INTO users (is_guest) VALUES (false) RETURNING id, is_guest');
  const server = createApp(database).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const localFetch = globalThis.fetch;
  const calls = [];
  let reply;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const endpoint = new URL(url);
    if (endpoint.origin === origin) return localFetch(url, init);
    const payload = JSON.parse(init.body);
    calls.push(endpoint.hostname);
    assert.equal(init.method, 'POST');
    assert.equal(init.redirect, 'error');
    assert.ok(init.signal instanceof AbortSignal);
    if (endpoint.hostname === 'opencode.ai') {
      assert.equal(endpoint.href, 'https://opencode.ai/inference/go/openai/v1/chat/completions');
      assert.equal(init.headers.authorization, 'Bearer synthetic-opencode-key');
      assert.match(init.headers['x-opencode-session'], /^[0-9a-f-]{36}$/i);
      assert.equal(payload.model, 'deepseek-v4.1-flash');
      assert.deepEqual(payload.thinking, { type: 'disabled' });
      assert.equal(payload.response_format.type, 'json_schema');
      assert.equal(payload.response_format.json_schema.strict, true);
    } else {
      assert.equal(endpoint.href, 'https://api.groq.com/openai/v1/chat/completions');
      assert.equal(init.headers.authorization, 'Bearer synthetic-groq-key');
      assert.equal(payload.response_format.type, 'json_object');
    }
    const result = reply(payload, endpoint.hostname);
    if (result instanceof Response) return result;
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(result) } }],
      usage: { prompt_tokens: 230, completion_tokens: 60, cost: 0 } });
  });

  async function request(path, body, status = 200) {
    const response = await fetch(origin + path, {
      ...(body !== undefined && { method: 'POST', body: JSON.stringify(body) }),
      headers: { authorization: `Bearer ${createAccessToken(user)}`, 'content-type': 'application/json' },
    });
    const data = await response.json();
    assert.equal(response.status, status, JSON.stringify(data));
    return data;
  }

  await t.test('AI Assistant saves localized replies and uses Groq after malformed JSON', async () => {
    const base = '/api/career-assistant/conversations';
    const { id } = await request(base, { language: 'zh-CN' }, 201);
    const path = `${base}/${id}/messages`;
    reply = ({ messages }) => {
      assert.equal(JSON.parse(messages[1].content).language, 'Simplified Chinese');
      return { reply: '先用模拟数据完成一个公交分析项目。' };
    };
    const first = await request(path, { message: '如何练习数据分析？', revision: 0 }, 201);
    assert.equal(first.turn.provider, 'opencode');
    assert.match(first.turn.assistant_message, /公交分析/);
    reply = (_, host) => host === 'opencode.ai'
      ? Response.json({ choices: [{ finish_reason: 'stop', message: { content: '{' } }] })
      : { reply: '先写一条查询，再检查结果。' };
    const second = await request(path, { message: '第一步是什么？', revision: 1 }, 201);
    assert.equal(second.turn.provider, 'groq');
    assert.deepEqual(calls, ['opencode.ai', 'opencode.ai', 'api.groq.com']);
    assert.deepEqual((await request(`${base}/${id}`)).turns, [first.turn, second.turn]);
  });

  await t.test('Career Roadmap persists a structured English plan', async () => {
    const callCount = calls.length;
    reply = ({ messages, max_tokens: maxTokens }) => {
      assert.equal(maxTokens, 4200);
      const input = JSON.parse(messages[1].content.split('\n').at(-1));
      assert.equal(input.profession.slug, 'data-analyst');
      return { milestones: ['Inspect columns', 'Check missing values', 'Group trips', 'Compare routes', 'Summarize findings']
        .map((title, index) => ({ title, objective: 'Practise using sample transit data.',
          action: `${title} in a sample dataset.`, outcome: `Save the result of check ${index + 1}.`,
          estimated_minutes: 25, skill_keys: [input.prioritized_skills[0].key], resource_ids: [], challenge_ids: [] })) };
    };
    const { roadmap } = await request('/api/roadmaps', {
      language: 'en', career_source: 'catalog', profession_slug: 'data-analyst', weekly_study_minutes: 60,
    }, 201);
    assert.equal(roadmap.personalization.provider, 'opencode');
    assert.equal(roadmap.milestones.length, 5);
    assert.equal(roadmap.milestones[4].title, 'Summarize findings');
    assert.deepEqual((await request(`/api/roadmaps/${roadmap.id}`)).roadmap, roadmap);
    assert.deepEqual(calls.slice(callCount), ['opencode.ai']);
  });

  await t.test('Interview Simulator uses DeepSeek for a follow-up and grounded feedback', async () => {
    const callCount = calls.length;
    const { session } = await request('/api/interviews', {
      profession_slug: 'backend-engineer', difficulty: 'beginner', language: 'zh-CN',
    }, 201);
    const path = `/api/interviews/${session.id}`;
    reply = ({ response_format: format, max_tokens: maxTokens }) => {
      assert.equal(maxTokens, 200);
      assert.equal(format.json_schema.schema.properties.choice.type, 'integer');
      return { choice: 0, quote: '检查了日志' };
    };
    const { session: followUp } = await request(`${path}/answers`, {
      question_id: session.current_question.id, answer: '我检查了日志。',
    });
    assert.equal(followUp.current_question.provider, 'opencode');
    assert.match(followUp.current_question.text, /检查了日志/);
    await request(`${path}/answers`, {
      question_id: followUp.current_question.id, answer: '我记录了测试结果。',
    });
    await request(`${path}/complete`, {});
    reply = ({ messages, max_tokens: maxTokens }) => {
      assert.equal(maxTokens, 2800);
      const { rounds } = JSON.parse(messages[1].content.split('\n').at(-1));
      return {
        criteria: rounds.flatMap(({ criteria }) => criteria.map(({ key }) => ({
          key, points: 1, evidence_number: 1, feedback: '说明了如何排查问题。',
          suggestion: '补充检查标准。', missing_knowledge: '',
        }))),
        improved_answers: rounds.map(({ question_id }) => ({
          question_id, example: '我会先说明检查哪些日志，并解释如何判断结果。',
        })),
      };
    };
    const { session: evaluated } = await request(`${path}/evaluate`, {});
    assert.equal(evaluated.evaluation.provider, 'opencode');
    assert.ok(evaluated.evaluation.criteria.length);
    assert.ok(evaluated.evaluation.criteria.every(({ evidence }) => evidence === '我检查了日志。'));
    assert.deepEqual((await request(path)).session.evaluation, evaluated.evaluation);
    assert.deepEqual(calls.slice(callCount), ['opencode.ai', 'opencode.ai']);
  });

  await t.test('CV analysis requires consent, redacts contact data and validates scores', async () => {
    const callCount = calls.length;
    const { resume } = await request('/api/resumes', {
      title: 'Synthetic resume', language: 'en', contact: { email: 'private@example.test', full_name: 'Test Person' },
      sections: { projects: [{ name: 'Transit dashboard', details: 'Test Person summarized transit data.' }] },
    }, 201);
    const path = '/api/resumes/analyses';
    const settings = { resume_id: resume.id, target_job_title: 'Data Analyst', career_level: 'student' };
    assert.equal((await request(path, settings)).report.ai.reason, 'consent_not_given');
    assert.equal(calls.length, callCount);
    reply = ({ messages, response_format: format, max_tokens: maxTokens }) => {
      assert.equal(maxTokens, 1800);
      assert.doesNotMatch(messages[1].content, /Test Person|private@example\.test/);
      const { evidence } = JSON.parse(messages[1].content);
      const evidenceId = evidence.find(({ text }) => text.includes('transit data')).id;
      assert.deepEqual(format.json_schema.schema.properties.criteria.items.properties.evidence_id.enum,
        evidence.map(({ id }) => id));
      return { criteria: [{ id: 'content_clarity', points: 5, evidence_id: evidenceId }],
        recommendations: [{ code: 'show_outcome', evidence_id: evidenceId, priority: 'high' }] };
    };
    const preview = await request(path, { ...settings, consent: true });
    assert.equal(preview.report.ai.provider, 'opencode');
    assert.equal(preview.report.recommendations[0].code, 'show_outcome');
    const saved = await request(`${path}/save`, {
      resume_id: preview.resume_id, report: preview.report, save_token: preview.save_token,
    }, 201);
    assert.deepEqual((await request(`${path}/${saved.id}`)).report, preview.report);

    reply = () => Response.json({ error: { code: 'content_policy_violation' } }, { status: 400 });
    const blocked = await request(path, { ...settings, consent: true });
    assert.equal(blocked.report.ai.reason, 'unavailable');
    assert.deepEqual(calls.slice(callCount), ['opencode.ai', 'opencode.ai']);
  });

  await t.test('OpenAPI documents the DeepSeek provider returned by Roadmap and Interview', async () => {
    const { components: { schemas } } = await request('/api-docs/openapi.json');
    assert.ok(schemas.Roadmap.properties.personalization.oneOf[0].properties.provider.enum.includes('opencode'));
    const { current_question: question, evaluation } = schemas.InterviewSessionResponse.properties.session.properties;
    assert.ok(question.properties.provider.enum.includes('opencode'));
    assert.ok(evaluation.properties.provider.enum.includes('opencode'));
  });
});
