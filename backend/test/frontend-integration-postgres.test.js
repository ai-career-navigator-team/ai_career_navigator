import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { after, test } from 'node:test';
import { createApp } from '../src/app.js';
import pool from '../src/db/pool.js';
import { createAccessToken } from '../src/services/auth.js';

after(() => pool.end());

test('Connected frontend releases preserve account data and the OpenAI-compatible provider',
  { skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1', timeout: 20_000 }, async (t) => {
    const db = await pool.connect();
    await db.query('BEGIN');
    t.after(async () => { await db.query('ROLLBACK'); db.release(); });
    const { rows: [owner, other, guest] } = await db.query(
      "INSERT INTO users (is_guest) VALUES (false), (false), (true) RETURNING id, is_guest",
    );
    const { rows: roles } = await db.query(
      "SELECT id, slug, title FROM career_roles WHERE slug IN ('data-analyst', 'backend-engineer') ORDER BY id",
    );
    assert.equal(roles.length, 2);
    const ids = roles.map(({ id }) => id);
    const matches = { professions: roles, directions: [], specializations: [], language: 'en',
      personalization: { roadmap: [{ phase: 'Practice', action: 'Run a query', outcome: 'One result' }] } };
    const assessmentId = randomUUID();
    const { rows: [assessment] } = await db.query(
      `INSERT INTO quiz_sessions (user_id, assessment_id, answers, trait_scores, recommended_roles, career_match)
       VALUES ($1, $2, '[]', '{"analytical":88}', $3, $4) RETURNING id`,
      [owner.id, assessmentId, JSON.stringify(roles), JSON.stringify(matches)],
    );

    const server = createApp(db).listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise(resolve => server.close(resolve)));
    const origin = 'http://127.0.0.1:' + server.address().port;
    const fetchReal = globalThis.fetch;
    const prompts = [];
    const providerSettings = {
      AI_PRIMARY_PROVIDER: 'openai-compatible',
      AI_SECONDARY_PROVIDER: '',
      AI_OPENAI_COMPATIBLE_BASE_URL: 'https://relay.test.invalid/v1',
      AI_OPENAI_COMPATIBLE_MODEL: 'deepseek-test-model',
      AI_OPENAI_COMPATIBLE_API_KEY: 'synthetic-key',
      AI_MIN_REQUEST_INTERVAL_MS: '0',
    };
    const previous = Object.fromEntries(Object.keys(providerSettings).map(key => [key, process.env[key]]));
    Object.assign(process.env, providerSettings);
    t.after(() => {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    });
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      assert.equal(String(url), 'https://relay.test.invalid/v1/chat/completions');
      assert.equal(options.headers.authorization, 'Bearer synthetic-key');
      const payload = JSON.parse(options.body);
      assert.equal(payload.model, 'deepseek-test-model');
      assert.equal(payload.response_format.type, 'json_schema');
      assert.ok(payload.max_completion_tokens > 0);
      const prompt = JSON.parse(payload.messages[1].content);
      prompts.push(prompt);
      const reply = payload.response_format.json_schema.schema.properties.reply
        ? { reply: prompt.language === 'Simplified Chinese' ? '选择一项数据分析任务，并记录你的发现。' : 'Choose a data analysis task and record your findings.' }
        : { recommendations: [{ action: 'clarify_requirements', evidence_id: 0 }] };
      return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(reply) } }] });
    });

    async function request(path, { method = 'GET', body, user = owner, status = 200 } = {}) {
      const response = await fetchReal(origin + '/api' + path, {
        method, headers: { authorization: 'Bearer ' + createAccessToken(user), 'content-type': 'application/json' },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      });
      const data = response.status === 204 ? null : await response.json();
      assert.equal(response.status, status, JSON.stringify(data));
      return data;
    }

    await t.test('comparison history and visibility persist with owner checks', async () => {
      const path = '/career-match/comparisons';
      const { comparison } = await request(path, { method: 'POST', body: { career_ids: ids }, status: 201 });
      assert.equal((await request(path, { method: 'POST', body: { career_ids: ids.toReversed() }, status: 201 })).comparison.id, comparison.id);
      assert.deepEqual((await request(path)).comparisons.map(({ career_ids }) => career_ids), [ids]);
      await request(path, { user: guest, status: 401 });
      assert.deepEqual((await request(path, { user: other })).comparisons, []);
      await request(path + '/' + comparison.id, { method: 'DELETE', user: other, status: 404 });
      await request(path + '/' + comparison.id, { method: 'DELETE', status: 204 });
      const visibility = '/career-match/history/' + assessment.id + '/visibility';
      await request(visibility, { method: 'PUT', body: { hidden: true }, user: other, status: 404 });
      await request(visibility, { method: 'PUT', body: { hidden: true }, status: 204 });
      assert.equal((await request('/assessment/history')).assessments[0].hidden_in_career_match, true);
      assert.equal((await request('/assessment/' + assessmentId)).complete, true);
      await request(visibility, { method: 'PUT', body: { hidden: false }, status: 204 });
      assert.equal((await request('/assessment/history')).assessments[0].hidden_in_career_match, undefined);
      const progress = '/career-match/history/' + assessment.id + '/guidance-progress';
      await request(progress + '/0', { method: 'PUT', body: { completed: true }, user: other, status: 404 });
      await request(progress + '/0', { method: 'PUT', body: { completed: true }, status: 204 });
      assert.deepEqual((await request(progress)).completed, [0]);
      await request(progress + '/0', { method: 'PUT', body: { completed: false }, status: 204 });
      assert.deepEqual((await request(progress)).completed, []);
    });

    await t.test('roadmap copies retain milestones with new IDs and zero progress', async () => {
      const plan = randomUUID();
      const task = randomUUID();
      await db.query(
        `INSERT INTO roadmaps (id, user_id, language, profession, prioritized_skills, personalization, weekly_study_minutes)
         VALUES ($1, $2, 'zh-CN', $3, '[]', '{}', 90)`, [plan, owner.id, JSON.stringify(roles[0])],
      );
      await db.query(
        `INSERT INTO roadmap_milestones (id, roadmap_id, position, title, action, outcome,
           estimated_minutes, resources, challenges, skill_keys, completed_at)
         VALUES ($1, $2, 1, 'Practice', 'Run a query', 'One result', 30, '[]', '[]', '{}', now())`, [task, plan],
      );
      const path = '/roadmaps/' + plan + '/duplicate';
      await request(path, { method: 'POST', user: other, status: 404 });
      const { roadmap } = await request(path, { method: 'POST', status: 201 });
      assert.equal(roadmap.language, 'zh-CN');
      assert.notEqual(roadmap.milestones[0].id, task);
      assert.equal(roadmap.progress.completed_milestones, 0);
      assert.equal((await request('/roadmaps/' + plan)).roadmap.progress.completed_milestones, 1);
      const milestones = '/roadmaps/' + roadmap.id + '/milestones';
      const body = { title: 'Review', action: 'Review the query', outcome: 'Notes', estimated_minutes: 15 };
      await request(milestones, { method: 'POST', body, user: other, status: 404 });
      const { roadmap: expanded } = await request(milestones, { method: 'POST', body, status: 201 });
      const ids = expanded.milestones.map(({ id }) => id).toReversed();
      const { roadmap: ordered } = await request(milestones + '/order', { method: 'PUT', body: { milestone_ids: ids } });
      assert.deepEqual(ordered.milestones.map(({ id }) => id), ids);
      const { roadmap: reduced } = await request(milestones + '/' + ids[0], { method: 'DELETE' });
      assert.equal(reduced.milestones.length, 1);
    });

    await t.test('learning starts synchronize, and résumé versions reference only owned sources', async () => {
      const { resources: [resource] } = await request('/learning/resources?language=zh-CN');
      await request('/learning/progress/' + resource.id, { method: 'PATCH', body: { started: true } });
      const started = (await request('/learning/progress?status=started')).progress;
      assert.equal(started[0].resource_id, resource.id);
      assert.ok(started[0].started_at);
      assert.deepEqual((await request('/learning/progress?status=started', { user: other })).progress, []);
      const create = (title, source_resume_id, user) => request('/resumes', {
        method: 'POST', body: { title, ...(source_resume_id && { source_resume_id }) }, user,
        status: !user || user === owner ? 201 : 404,
      });
      const { resume: source } = await create('Original');
      await create('Foreign copy', source.id, other);
      const { resume: copy } = await create('Optimized', source.id);
      assert.equal(copy.source_resume_id, source.id);
      assert.equal((await request('/resumes')).resumes.find(record => record.id === copy.id).source_resume_id, source.id);
    });

    await t.test('organizations, contacts, and drafts synchronize without cross-account writes', async () => {
      for (const [kind, details] of [
        ['organizations', { website: 'https://example.test/', notes: 'Research laboratory' }],
        ['contacts', { organization: 'Research laboratory', role: 'Researcher' }],
        ['messages', { recipient: 'Researcher', content: 'Could we discuss your work?' }],
      ]) {
        const path = '/jobs/workspace/' + kind;
        const { record } = await request(path, { method: 'POST', body: { title: 'Record', details }, status: 201 });
        const change = { method: 'PATCH', body: { title: 'Updated record', details, revision: record.revision } };
        await request(path + '/' + record.id, { ...change, user: other, status: 404 });
        await request(path + '/' + record.id, change);
        await request(path + '/' + record.id, { ...change, status: 409 });
        assert.equal((await request(path)).records[0].title, 'Updated record');
        assert.deepEqual((await request(path, { user: other })).records, []);
        await request(path + '/' + record.id, { method: 'DELETE', status: 204 });
      }
      const { job } = await request('/jobs/saved', { method: 'POST', status: 201,
        body: { title: 'Example application', url: 'https://example.test/application' } });
      const update = { method: 'PATCH', body: { follow_up_on: '2027-01-15', next_action: 'Follow up with the hiring team' } };
      await request('/jobs/saved/' + job.id, { ...update, user: other, status: 404 });
      await request('/jobs/saved/' + job.id, update);
      assert.equal((await request('/jobs/saved/' + job.id)).job.follow_up_on, '2027-01-15');
    });

    await t.test('localized analysis and Assistant use the RelayRouter-compatible transport', async () => {
      for (const language of ['en', 'zh-CN']) {
        const analysis = await request('/jobs/analyze', { method: 'POST', body: {
          title: 'Training program', description: 'Review the eligibility requirements.', language, save: true,
        } });
        assert.equal(analysis.language, language);
        assert.equal(analysis.personalization.provider, 'openai-compatible');
        assert.ok(analysis.saved_analysis_id);
        const { id } = await request('/career-assistant/conversations', { method: 'POST', body: { language }, status: 201 });
        const { turn } = await request('/career-assistant/conversations/' + id + '/messages', { method: 'POST', status: 201,
          body: { message: 'Suggest a practical project', revision: 0, context: ['assessment', 'career_match'] } });
        assert.equal(turn.provider, 'openai-compatible');
        assert.deepEqual(turn.context_used, ['assessment', 'career_match']);
        assert.equal(/\p{Script=Han}/u.test(turn.assistant_message), language === 'zh-CN');
        assert.equal(prompts.at(-1).context.assessment.traits.analytical, 88);
        assert.equal(prompts.at(-1).context.career_match.length, roles.length);
        assert.equal(prompts.at(-1).context.career_match[0].slug, roles[0].slug);
      }
      assert.equal((await request('/jobs/workspace/analyses')).records.length, 2);
      assert.deepEqual((await request('/jobs/workspace/analyses', { user: other })).records, []);
    });
  });
