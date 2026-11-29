import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { createApp } from '../src/app.js';
import pool from '../src/db/pool.js';
import { resetGeminiStateForTests, setAiProvidersForTests } from '../src/services/ai-service.js';
import { createAccessToken } from '../src/services/auth.js';
import { deliverNotificationEmails } from '../src/services/notification-email.js';

after(() => pool.end());

test('saved careers, notebooks, certificates, academic directions, notifications and opportunity analysis persist with owner isolation', {
  skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1',
}, async () => {
  const server = createApp(pool).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port + '/api';
  const owners = [];
  let announcement;
  async function register(language) {
    const { rows: [row] } = await pool.query(
      'INSERT INTO users (email, is_guest, preferred_language) VALUES ($1, false, $2) RETURNING id, is_guest, session_version',
      [randomUUID() + '@example.test', language],
    );
    owners.push(row.id);
    return createAccessToken(row);
  }
  let token;
  async function request(path, { method = 'GET', body, identity = token, status = 200 } = {}) {
    const response = await fetch(origin + path, { method,
      headers: { ...(identity && { authorization: 'Bearer ' + identity }), ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
    assert.equal(response.status, status, method + ' ' + path);
    return status === 204 ? null : response.json();
  }

  try {
    token = await register('zh-CN');
    const other = await register('en');
    await request('/careers/saved', { identity: null, status: 401 });
    const active = await request('/careers?view=picker');
    assert.equal(active.length, 341);
    const academic = await request('/careers/academic-directions?profession_slug=software-engineer&language=zh-CN', { identity: null });
    assert.deepEqual(academic.academic_directions.map(({ title }) => title), ['计算机科学', '软件工程']);
    assert.ok(academic.academic_directions.every(({ related_professions }) => related_professions.some(({ slug }) => slug === 'software-engineer')));
    const saved = await request('/careers/saved/software-engineer', { method: 'PUT' });
    assert.deepEqual(await request('/careers/saved/software-engineer', { method: 'PUT' }), saved);
    assert.equal((await request('/careers/saved')).saved_careers[0].career.id, saved.career.id);
    assert.deepEqual((await request('/careers/saved', { identity: other })).saved_careers, []);
    await request('/careers/saved/software-engineer', { method: 'DELETE', identity: other, status: 404 });

    const { item: notebook } = await request('/learning/notebooks', { method: 'POST', body: { title: '学习笔记' }, status: 201 });
    const note = { title: '第一课', content: '记录学习进度。', notebook_id: notebook.id };
    await request('/learning/notes', { method: 'POST', body: note, identity: other, status: 404 });
    const { item: savedNote } = await request('/learning/notes', { method: 'POST', body: note, status: 201 });
    assert.equal((await request('/learning/notes?notebook_id=' + notebook.id)).notes[0].id, savedNote.id);
    await request('/learning/notes/' + savedNote.id, { identity: other, status: 404 });
    await request('/learning/notebooks/' + notebook.id, { method: 'DELETE', status: 204 });
    assert.equal((await request('/learning/notes?notebook_id=unfiled')).notes[0].notebook_id, null);
    const { item: certificate } = await request('/learning/certificates', {
      method: 'POST', body: { title: '课程完成记录', issuer: 'Example course provider', earned_on: '2024-02-29' }, status: 201,
    });
    assert.equal(certificate.verification, 'self_reported');
    assert.equal(certificate.earned_on, '2024-02-29');
    await request('/learning/certificates/' + certificate.id, { method: 'PATCH', body: { verification: 'verified' }, status: 400 });
    await request('/learning/certificates/' + certificate.id, { method: 'DELETE', identity: other, status: 404 });

    await pool.query('UPDATE users SET email_verified_at = now() WHERE id = $1', [owners[0]]);
    await request('/settings', { method: 'PATCH', body: { notification_settings: { job_alerts: true, learning_reminders: true, platform_updates: true, email_notifications: true } } });
    const { rows: [published] } = await pool.query(
      "INSERT INTO platform_announcements (message_en, message_zh) VALUES ('Test announcement', '版本公告') RETURNING id",
    );
    announcement = published.id;
    const { resources: [resource] } = await request('/learning/resources');
    const progressPath = '/learning/progress/' + resource.id;
    await request(progressPath, { method: 'PATCH', body: { remind_at: new Date(Date.now() + 60000).toISOString(), bookmarked: true } });
    assert.equal((await request('/learning/progress?status=scheduled')).progress[0].resource_id, resource.id);
    await pool.query("UPDATE learning_resource_progress SET remind_at = now() - interval '1 second' WHERE user_id = $1", [owners[0]]);
    const { job } = await request('/jobs/saved', { method: 'POST', body: { title: 'Example role', url: 'https://example.test/role' }, status: 201 });
    await request('/jobs/saved/' + job.id, { method: 'PATCH', body: { status: 'applied' } });
    const notifications = await request('/notifications');
    const kinds = notifications.notifications.map(({ kind }) => kind).sort();
    assert.deepEqual(kinds, ['job_status_changed', 'learning_reminder', 'platform_update']);
    assert.equal(notifications.notifications.find(({ kind }) => kind === 'platform_update').message, '版本公告');
    assert.deepEqual(await request('/notifications'), notifications);
    const sent = [];
    const deliver = () => deliverNotificationEmails(pool, async (message) => sent.push(message));
    const reports = await Promise.all([deliver(), deliver()]);
    assert.equal(reports.reduce((sum, report) => sum + report.sent, 0), 3);
    assert.equal(new Set(sent.map(({ idempotencyKey }) => idempotencyKey)).size, 3);
    assert.ok(sent.every(({ subject }) => /\p{Script=Han}/u.test(subject)));
    assert.equal((await deliver()).sent, 0);
    assert.deepEqual((await request('/notifications', { identity: other })).notifications, []);

    await request('/profile', { method: 'PATCH', body: { career_goals: '积累软件开发经验' } });
    await request('/skills', { method: 'POST', body: { name: 'Java', self_assessed_level: 3 }, status: 201 });
    const opportunity = { saved_job_id: job.id, description: 'Work with JavaScript and Java.', profession_slug: 'software-engineer' };
    await request('/jobs/analyze', { method: 'POST', body: opportunity, identity: other, status: 404 });
    await request('/jobs/analyze', { method: 'POST', body: { ...opportunity, resume_context: { consent: false } }, status: 400 });
    const fallback = await request('/jobs/analyze', { method: 'POST', body: opportunity });
    assert.equal(fallback.personalization.status, 'fallback');
    assert.equal(fallback.career_goals, '积累软件开发经验');
    assert.deepEqual(fallback.matched_skills.map(({ name }) => name), ['Java']);

    resetGeminiStateForTests();
    setAiProvidersForTests([{ id: 'test-provider', generate: async () =>
      JSON.stringify({ recommendations: [{ action: 'document_evidence', evidence_id: 1 }] }) }]);
    const personalized = await request('/jobs/analyze', { method: 'POST', body: opportunity });
    assert.equal(personalized.personalization.status, 'ai');
    assert.equal(personalized.recommendations[0].evidence.source, 'skill_record');
    assert.match(personalized.recommendations[0].text, /\p{Script=Han}/u);
    resetGeminiStateForTests();
    setAiProvidersForTests([{ id: 'test-provider', generate: async () =>
      JSON.stringify({ recommendations: [{ action: 'document_evidence', evidence_id: 9999 }] }) }]);
    const invalid = await request('/jobs/analyze', { method: 'POST', body: opportunity });
    assert.deepEqual(invalid.personalization, { status: 'fallback', reason: 'invalid_response' });
    await request('/careers/saved/software-engineer', { method: 'DELETE', status: 204 });
  } finally {
    resetGeminiStateForTests();
    await pool.query('DELETE FROM users WHERE id = ANY($1::integer[])', [owners]);
    if (announcement) await pool.query('DELETE FROM platform_announcements WHERE id = $1', [announcement]);
    await new Promise(resolve => server.close(resolve));
  }
});
