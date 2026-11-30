import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { after, test } from 'node:test';
import { createApp } from '../src/app.js';
import pool from '../src/db/pool.js';
import { resetGeminiStateForTests, setAiProvidersForTests } from '../src/services/assessment-ai.js';
import { createAccessToken } from '../src/services/auth.js';

after(() => pool.end());

test('migration 018 preserves a pre-existing interview transcript and score',
  { skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1' }, async () => {
    const migrations = new URL('../database/migrations/', import.meta.url);
    const [original, upgrade] = await Promise.all([
      readFile(new URL('005_interview_simulator.sql', migrations), 'utf8'),
      readFile(new URL('018_interview_modes_and_controls.sql', migrations), 'utf8'),
    ]);
    const database = await pool.connect();
    try {
      await database.query('BEGIN');
      await database.query('CREATE SCHEMA interview_upgrade_test');
      await database.query('SET LOCAL search_path TO interview_upgrade_test, public');
      await database.query(original);
      const { rows: [user] } = await database.query('INSERT INTO public.users (is_guest) VALUES (false) RETURNING id');
      const rounds = Array.from({ length: 3 }, (_, index) => ({
        question: { id: `question-${index}`, text: '请描述一次排查问题的经历。' },
        answer: '我检查了日志。',
        follow_up: { id: `follow-up-${index}`, text: '你如何确认结果？' },
        follow_up_answer: '我重复运行了测试。',
      }));
      const { rows: [before] } = await database.query(
        `INSERT INTO interview_sessions AS session (id, user_id, profession, difficulty, language, rounds, revision, evaluation)
         VALUES ('8aaf90f3-7bf7-4b78-bbe4-91702ac29699', $1, '{}', 'beginner', 'zh-CN', $2, 8,
                 '{"status":"ai","points":8,"max_points":12}')
         RETURNING to_jsonb(session) AS original`,
        [user.id, JSON.stringify(rounds)],
      );
      await database.query(upgrade);
      const { rows: [afterMigration] } = await database.query(
        `SELECT to_jsonb(session) - ARRAY['mode', 'paused_at', 'ended_early_at'] AS original,
                mode, paused_at, ended_early_at FROM interview_sessions session`,
      );
      assert.deepEqual(afterMigration, { ...before, mode: 'mixed', paused_at: null, ended_early_at: null });
    } finally {
      await database.query('ROLLBACK');
      database.release();
    }
  });

test('interview ownership, saved progress, grounded feedback and retries work against PostgreSQL',
  { skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1', timeout: 20000 }, async () => {
    const database = await pool.connect();
    let server;
    try {
      await database.query('BEGIN');
      const { rows: identities } = await database.query(
        'INSERT INTO users (is_guest) VALUES (false), (false), (true) RETURNING id, is_guest',
      );
      const tokens = identities.map(createAccessToken);
      server = createApp(database).listen(0, '127.0.0.1');
      await once(server, 'listening');
      const origin = `http://127.0.0.1:${server.address().port}`;
      async function request(path, { identity = 0, method = 'GET', body } = {}) {
        const result = await fetch(origin + path, {
          method,
          headers: {
            ...(tokens[identity] && { authorization: `Bearer ${tokens[identity]}` }),
            ...(body && { 'content-type': 'application/json' }),
          },
          body: body && JSON.stringify(body),
        });
        return { status: result.status, data: result.status === 204 ? null : await result.json() };
      }

      const base = '/api/interviews';
      const spec = await request('/api-docs/openapi.json');
      assert.equal(spec.status, 200);
      assert.deepEqual(spec.data.paths[`${base}/{id}/evaluate`].post.security, [{ bearerAuth: [] }]);
      assert.equal((await fetch(origin + '/api-docs/')).status, 200);
      const settings = { profession_slug: 'backend-engineer', difficulty: 'beginner', language: 'zh-CN' };
      const start = (body = settings, identity = 0) => request(base, { method: 'POST', identity, body });
      assert.equal((await start(settings, 2)).status, 401);
      assert.equal((await start(settings, 3)).status, 401);
      assert.equal((await start({ ...settings, difficulty: 'unknown' })).status, 400);
      await database.query("UPDATE users SET preferred_language = 'zh-CN' WHERE id = $1", [identities[1].id]);
      const localized = await start({ ...settings, language: undefined }, 1);
      assert.equal(localized.status, 201);
      assert.equal(localized.data.session.language, 'zh-CN');
      assert.match(localized.data.session.current_question.text, /\p{Script=Han}/u);
      assert.equal((await request(`${base}/${localized.data.session.id}`, { method: 'DELETE', identity: 1 })).status, 204);
      assert.equal((await start({ ...settings, language: 'fr' })).status, 400);
      assert.equal((await start({ ...settings, profession_slug: 'unknown-career' })).status, 404);
      const created = await start();
      assert.equal(created.status, 201);
      let { session } = created.data;
      const path = `${base}/${session.id}`;
      const evaluate = (identity = 0) => request(`${path}/evaluate`, { method: 'POST', identity });
      const submit = (question_id, answer) => request(`${path}/answers`, { method: 'POST', body: { question_id, answer } });
      assert.equal(session.profession.slug, settings.profession_slug);
      assert.equal(session.difficulty, settings.difficulty);
      assert.equal(session.language, settings.language);
      assert.match(session.current_question.text, /\p{Script=Han}/u);
      assert.equal(session.current_question.relevance, 'profession');
      assert.deepEqual(session.progress, { answered: 0, total: 6 });
      assert.equal((await request(path, { identity: 1 })).status, 404);
      assert.equal((await evaluate(1)).status, 404);
      assert.equal((await evaluate()).status, 409);
      assert.equal((await request(`${path}/evaluate`, { method: 'POST', body: { unexpected: true } })).status, 400);
      assert.equal((await submit('out-of-order-id', '提交内容')).status, 409);

      let calls = 0;
      setAiProvidersForTests([{
        id: 'gemini', model: 'interview-fixture',
        async generate({ contents }) {
          calls += 1;
          const input = JSON.parse(contents.split('\n').at(-1));
          assert.ok(input.answer.includes('重复请求'));
          return JSON.stringify({ choice: 1, quote: '重复请求' });
        },
      }]);
      const first = session.current_question.id;
      const followUp = await submit(first, '我用重复请求检查了结果。');
      assert.equal(followUp.status, 200);
      session = followUp.data.session;
      assert.equal(session.current_question.source, 'ai');
      assert.match(session.current_question.text, /你提到“重复请求”/u);
      assert.equal((await submit(first, '重复提交')).status, 409);
      assert.equal(calls, 1);

      setAiProvidersForTests([]);
      while (session.current_question) {
        const next = await submit(session.current_question.id, '我记录了结果。');
        assert.equal(next.status, 200);
        session = next.data.session;
      }
      assert.equal(session.status, 'completed');
      assert.equal(session.transcript.length, 6);
      assert.equal(session.transcript.filter(({ question }) => question.source === 'fallback').length, 2);
      const noProvider = (await evaluate()).data.session;
      assert.equal(noProvider.evaluation_status, 'unavailable');
      assert.deepEqual(noProvider.evaluation, { status: 'unavailable', reason: 'not_configured', scope: 'practice_interview' });
      assert.equal(noProvider.score, null);
      assert.deepEqual(noProvider.transcript, session.transcript);

      resetGeminiStateForTests();
      setAiProvidersForTests([{
        id: 'gemini', model: 'invalid-interview-fixture',
        async generate({ contents }) {
          const { rounds } = JSON.parse(contents.split('\n').at(-1));
          return JSON.stringify({ criteria: rounds.flatMap(({ criteria }) => criteria.map(({ key }) => ({
            key, points: 2, evidence_number: 999, missing_knowledge: '', feedback: '回答完整。', suggestion: '',
          }))) });
        },
      }]);
      assert.equal((await evaluate()).data.session.evaluation.reason, 'invalid_response');

      resetGeminiStateForTests();
      let missingExamplesCalls = 0;
      setAiProvidersForTests([{
        id: 'gemini', model: 'missing-examples-fixture', attemptLimit: 1,
        async generate({ contents }) {
          missingExamplesCalls += 1;
          const { rounds } = JSON.parse(contents.split('\n').at(-1));
          return JSON.stringify({ criteria: rounds.flatMap(({ criteria }) => criteria.map(({ key }) => ({
            key, points: 2, evidence_number: 1, missing_knowledge: '', feedback: '回答完整。', suggestion: '',
          }))) });
        },
      }, {
        id: 'secondary', model: 'interview-outage-fixture',
        async generate() { throw Object.assign(new Error('Service unavailable'), { status: 503 }); },
      }]);
      const failed = (await evaluate()).data.session;
      assert.equal(failed.evaluation.reason, 'service_unavailable');
      assert.equal(failed.score, null);
      assert.deepEqual(failed.transcript, session.transcript);
      assert.equal(missingExamplesCalls, 1);

      resetGeminiStateForTests();
      let beginEvaluation;
      let finishEvaluation;
      const started = new Promise((resolve) => { beginEvaluation = resolve; });
      const waiting = new Promise((resolve) => { finishEvaluation = resolve; });
      let primaryCalls = 0;
      setAiProvidersForTests([{
        id: 'primary', model: 'invalid-structured-feedback',
        async generate() {
          primaryCalls += 1;
          return '{}';
        },
      }, {
        id: 'gemini', model: 'interview-fixture',
        async generate({ contents, schema }) {
          calls += 1;
          beginEvaluation();
          await waiting;
          const { rounds } = JSON.parse(contents.split('\n').at(-1));
          assert.deepEqual(schema.properties.improved_answers.items.properties.question_id.enum, rounds.map(({ question_id }) => question_id));
          return JSON.stringify({
            points: 999,
            improved_answers: rounds.map(({ question_id }) => ({
              question_id, example: '我记录了结果，并会用预先设定的标准核对这些结果。',
            })),
            criteria: rounds.flatMap(({ criteria }) => criteria.map(({ key }, index) => ({
              key, points: index === 0 ? 2 : 1, evidence_number: 1, missing_knowledge: index === 0 ? '' : '检查标准',
              feedback: index === 0 ? '说明了如何记录结果。' : '需要说明检查标准。',
              suggestion: index === 0 ? '' : '说明你如何判断结果是否符合预期。',
            }))),
          });
        },
      }]);
      const beforeLimit = await database.query(
        'SELECT request_count FROM ai_usage_daily WHERE user_id = $1 AND usage_date = CURRENT_DATE',
        [identities[0].id],
      );
      // A follow-up and two evaluation actions; model retries do not consume additional account units.
      assert.equal(beforeLimit.rows[0].request_count, 3);
      await database.query(
        'UPDATE ai_usage_daily SET request_count = request_limit WHERE user_id = $1 AND usage_date = CURRENT_DATE',
        [identities[0].id],
      );
      const limited = (await evaluate()).data.session;
      assert.equal(limited.evaluation.reason, 'daily_limit');
      assert.ok(Date.parse(limited.evaluation.retry_at) > Date.now());
      assert.deepEqual(limited.transcript, session.transcript);
      assert.equal(calls, 1);
      assert.equal(primaryCalls, 0);
      await database.query(
        'UPDATE ai_usage_daily SET usage_date = CURRENT_DATE - 1 WHERE user_id = $1',
        [identities[0].id],
      );
      const active = evaluate();
      const concurrent = await Promise.race([started.then(() => evaluate()), active]).finally(finishEvaluation);
      assert.equal(concurrent.status, 202);
      const evaluated = (await active).data.session;
      assert.equal(evaluated.evaluation_status, 'ai');
      assert.deepEqual(evaluated.score, { points: 9, max_points: 12 });
      assert.equal(evaluated.evaluation.criteria.length, 6);
      assert.equal(evaluated.evaluation.strengths.length, 1);
      assert.equal(evaluated.evaluation.mistakes.length, 1);
      assert.deepEqual(evaluated.evaluation.missing_knowledge, ['检查标准']);
      assert.equal(evaluated.evaluation.criteria[0].evidence, '我用重复请求检查了结果。');
      assert.equal(evaluated.evaluation.suggestions.length, 1);
      assert.deepEqual(evaluated.evaluation.improved_answers.map(({ question_id }) => question_id),
        evaluated.transcript.filter(({ question }) => question.type !== 'follow_up').map(({ question }) => question.id));
      assert.equal((await evaluate()).data.session.evaluation.points, 9);
      assert.equal(calls, 2);
      assert.equal(primaryCalls, 1);
      assert.deepEqual((await request(path)).data.session, evaluated);
      const history = (await request(base)).data;
      assert.equal(history.sessions.length, 1);
      assert.deepEqual(history.sessions[0].progress, { answered: 6, total: 6 });
      assert.deepEqual(history.sessions[0].score, evaluated.score);
      assert.deepEqual((await request(base, { identity: 1 })).data.sessions, []);
      const usage = await database.query(
        'SELECT request_count FROM ai_usage_daily WHERE user_id = $1 AND usage_date = CURRENT_DATE',
        [identities[0].id],
      );
      assert.equal(usage.rows[0].request_count, 1);

      const post = (target, body, identity = 0) => request(target, { method: 'POST', body, identity });
      assert.equal((await request(`${base}/analytics`, { identity: 2 })).status, 401);
      assert.equal((await start({ ...settings, mode: 'unknown' })).status, 400);
      assert.equal((await start({ ...settings, mode: 'custom', custom_questions: [] })).status, 400);
      assert.equal((await start({ ...settings, mode: 'custom', custom_questions: ['   '] })).status, 400);
      assert.equal((await start({ ...settings, custom_questions: ['Invalid field for mixed mode'] })).status, 400);
      const technical = (await start({ ...settings, mode: 'technical' })).data.session;
      assert.ok(['technical', 'problem-solving'].includes(technical.current_question.type));
      const behavioral = (await start({ ...settings, language: 'en', mode: 'behavioral' })).data.session;
      assert.ok(['behavioral', 'situational'].includes(behavioral.current_question.type));
      assert.equal((await post(`${base}/${behavioral.id}/pause`)).data.session.status, 'paused');
      const customStart = await start({
        ...settings, language: 'en', mode: 'custom',
        custom_questions: ['Describe an incident.', 'Explain a test.', 'Describe a trade-off.'],
      });
      assert.equal(customStart.status, 201);
      const custom = customStart.data.session;
      const customPath = `${base}/${custom.id}`;
      const customAction = (action, body, identity) => post(`${customPath}/${action}`, body, identity);
      assert.equal(custom.current_question.text, 'Describe an incident.');
      for (const action of ['pause', 'resume', 'complete']) {
        assert.equal((await customAction(action, undefined, 1)).status, 404);
      }
      assert.equal((await customAction('skip', { question_id: custom.current_question.id }, 1)).status, 404);
      assert.equal((await request(customPath, { method: 'DELETE', identity: 1 })).status, 404);
      const paused = (await customAction('pause')).data.session;
      assert.equal(paused.status, 'paused');
      assert.ok(paused.paused_at);
      assert.equal(paused.current_question, null);
      assert.deepEqual((await request(customPath)).data.session, paused);
      assert.equal((await customAction('answers', { question_id: custom.current_question.id, answer: 'Answer' })).status, 409);
      assert.equal((await customAction('skip', { question_id: custom.current_question.id })).status, 409);
      assert.deepEqual((await customAction('pause')).data.session, paused);
      assert.deepEqual((await customAction('resume')).data.session.current_question, custom.current_question);
      const skippedMain = (await customAction('skip', { question_id: custom.current_question.id })).data.session;
      assert.equal(skippedMain.skipped, 1);
      assert.equal(skippedMain.current_question.text, 'Explain a test.');
      assert.equal((await customAction('skip', { question_id: custom.current_question.id })).status, 409);
      setAiProvidersForTests([]);
      const answered = (await customAction('answers', {
        question_id: skippedMain.current_question.id, answer: 'I verified the output against a fixture.',
      })).data.session;
      assert.equal(answered.current_question.type, 'follow_up');
      assert.equal(answered.current_question.source, 'fallback');
      const skippedFollowUp = (await customAction('skip', { question_id: answered.current_question.id })).data.session;
      assert.equal(skippedFollowUp.current_question.text, 'Describe a trade-off.');
      assert.deepEqual(skippedFollowUp.progress, { answered: 1, total: 6 });
      assert.equal(skippedFollowUp.skipped, 2);
      await customAction('pause');
      const closed = (await customAction('complete')).data.session;
      assert.equal(closed.status, 'completed');
      assert.ok(closed.ended_early_at);
      assert.equal(closed.paused_at, null);
      assert.equal(closed.transcript.length, 1);
      assert.deepEqual((await customAction('complete')).data.session, closed);

      let partialCalls = 0;
      setAiProvidersForTests([{
        id: 'gemini', model: 'partial-interview-fixture',
        async generate({ contents }) {
          partialCalls += 1;
          const { rounds } = JSON.parse(contents.split('\n').at(-1));
          assert.equal(rounds.length, 1);
          assert.equal(rounds[0].follow_up, null);
          return JSON.stringify({
            improved_answers: [{ question_id: rounds[0].question_id, example: 'I compared actual and expected fixture output.\nI used <fixture name>.' }],
            criteria: rounds[0].criteria.map(({ key }, index) => ({
              key, points: index ? 0 : 1, evidence_number: index ? 0 : 1, missing_knowledge: index ? '' : 'Expected output',
              feedback: 'The answer mentions verification.',
              suggestion: 'Describe the expected output.',
            })),
          });
        },
      }]);
      const partial = (await customAction('evaluate')).data.session;
      assert.deepEqual(partial.score, { points: 1, max_points: 4 });
      assert.equal(partialCalls, 1);
      assert.equal(partial.evaluation.improved_answers[0].example, 'I compared actual and expected fixture output. I used [fixture name].');
      const empty = (await start({ ...settings, mode: 'custom', custom_questions: ['请描述一个项目。'] })).data.session;
      assert.deepEqual(empty.progress, { answered: 0, total: 2 });
      const emptyPath = `${base}/${empty.id}`;
      const allSkipped = (await post(`${emptyPath}/skip`, { question_id: empty.current_question.id })).data.session;
      assert.equal(allSkipped.status, 'completed');
      assert.equal(allSkipped.ended_early_at, null);
      assert.equal((await post(`${emptyPath}/evaluate`)).data.session.evaluation.reason, 'no_answers');
      assert.equal(partialCalls, 1);

      const analyticsPath = `${base}/analytics`;
      const analytics = (await request(analyticsPath)).data;
      assert.deepEqual(analytics.totals, {
        sessions: 5, in_progress: 1, paused: 1, completed: 3, ended_early: 1,
        answered: 7, skipped: 3, scored: 2, average_percent: 50,
      });
      assert.equal(analytics.by_mode.custom.average_percent, 25);
      assert.equal(analytics.by_mode.technical.average_percent, null);
      assert.equal(analytics.recent_scores.length, 2);
      const recentPartial = analytics.recent_scores[0];
      assert.equal(recentPartial.id, custom.id);
      assert.equal(recentPartial.ended_early, true);
      assert.equal(recentPartial.answered, 1);
      assert.equal(recentPartial.planned, 6);
      assert.equal(recentPartial.percent, 25);
      const other = (await request(analyticsPath, { identity: 1 })).data;
      assert.equal(other.totals.sessions, 0);
      assert.equal(other.totals.average_percent, null);
      assert.deepEqual(other.by_mode, {});
      assert.deepEqual(other.recent_scores, []);
      assert.equal((await request(customPath, { method: 'DELETE' })).status, 204);
      assert.equal((await request(customPath)).status, 404);
      assert.equal((await request(customPath, { method: 'DELETE' })).status, 404);
      assert.equal((await request(base)).data.sessions.some(({ id }) => id === custom.id), false);
      assert.equal((await request(analyticsPath)).data.totals.average_percent, 75);

      const quotaSession = (await start({ ...settings, language: 'en' }, 1)).data.session;
      let followUpCalls = 0;
      const unavailableFollowUp = {
        async generate() {
          followUpCalls += 1;
          throw Object.assign(new Error('Service unavailable'), { status: 503 });
        },
      };
      resetGeminiStateForTests();
      setAiProvidersForTests([
        { id: 'primary', model: 'follow-up-unavailable', ...unavailableFollowUp },
        { id: 'secondary', model: 'follow-up-unavailable', ...unavailableFollowUp },
      ]);
      await database.query(
        'INSERT INTO ai_usage_daily (user_id, usage_date, request_count, request_limit) VALUES ($1, CURRENT_DATE, 27, 30)',
        [identities[1].id],
      );
      const answerAsOwner = (question) => post(`${base}/${quotaSession.id}/answers`, {
        question_id: question.id, answer: 'I verified the expected output against a fixture.',
      }, 1);
      const withFallback = (await answerAsOwner(quotaSession.current_question)).data.session;
      assert.equal(withFallback.current_question.reason, 'service_unavailable');
      assert.equal(followUpCalls, 1);
      const afterFollowUp = (await answerAsOwner(withFallback.current_question)).data.session;
      const reserved = (await answerAsOwner(afterFollowUp.current_question)).data.session;
      assert.equal(reserved.current_question.reason, 'interview_feedback_reserved');
      assert.equal(followUpCalls, 1);
    } finally {
      resetGeminiStateForTests();
      if (server) await new Promise((resolve) => server.close(resolve));
      await database.query('ROLLBACK');
      database.release();
    }
  });
