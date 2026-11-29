import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { after, test } from 'node:test';
import { createApp } from '../src/app.js';
import pool from '../src/db/pool.js';
import { resetGeminiStateForTests, setAiProvidersForTests } from '../src/services/ai-service.js';
import { createAccessToken } from '../src/services/auth.js';

const docx = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function document(lines) {
  return execFileSync('python3', ['-I', '-c', [
    'from zipfile import ZipFile',
    'from xml.sax.saxutils import escape',
    'import sys',
    'with ZipFile(sys.stdout.buffer, "w") as archive:',
    '    archive.writestr("[Content_Types].xml", \'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>\')',
    '    body = "".join("<w:p><w:r><w:t>" + escape(line) + "</w:t></w:r></w:p>" for line in sys.argv[1:])',
    '    archive.writestr("word/document.xml", \'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>\' + body + \'</w:body></w:document>\')',
  ].join('\n'), ...lines]);
}

after(() => pool.end());
test('contrasting uploaded résumés change Software Engineer roadmap focus and remain private', {
  skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1', timeout: 25_000,
}, async () => {
  const database = await pool.connect();
  let server;
  try {
    await database.query('BEGIN');
    const { rows: [owner, other] } = await database.query(
      'INSERT INTO users (is_guest) VALUES (false), (false) RETURNING id, is_guest',
    );
    const { rows: [role] } = await database.query("SELECT * FROM career_roles WHERE slug = 'software-engineer'");
    await database.query(
      "INSERT INTO quiz_sessions (user_id, answers, trait_scores, recommended_roles) VALUES ($1, '[]', '{}', $2)",
      [owner.id, JSON.stringify([role])],
    );
    server = createApp(database).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port;
    async function request(path, { body, method = 'GET', user = owner, status = 200 } = {}) {
      const binary = Buffer.isBuffer(body);
      const response = await fetch(url + path, { method, headers: {
        authorization: 'Bearer ' + createAccessToken(user),
        ...(body && { 'content-type': binary ? docx : 'application/json' }),
      }, body: binary ? body : body && JSON.stringify(body) });
      assert.equal(response.status, status, method + ' ' + path);
      return response.json();
    }
    async function upload(lines, language) {
      const uploaded = await request('/api/resumes/upload?language=' + language, {
        method: 'POST', body: document(lines), status: 201,
      });
      assert.ok(uploaded.resume.extracted_text.length > 0);
      assert.ok(uploaded.extraction.sections.work_experience?.length);
      return uploaded.resume.id;
    }
    const engineering = await upload([
      'Fixture Contact Name', 'Email: fixture-private@example.test', 'Work Experience',
      'Built a backend service using Python and maintained Git pull requests.',
      'Wrote pytest unit tests for scheduled report generation.', 'Skills: Python, Git, pytest',
    ], 'en');
    const operations = await upload([
      '姓名：测试身份', '工作经历', '核对库存数据并编制周报。', '记录流程和交接步骤。',
      '尚未使用 Git 或自动化测试。',
    ], 'zh-CN');
    const inputs = [];
    let weak = false;
    function setupProvider() {
      resetGeminiStateForTests();
      setAiProvidersForTests([{ id: 'openrouter', model: 'test', async generate({ contents }) {
        const input = JSON.parse(contents.split('\n').at(-1));
        inputs.push(input);
        const focuses = input.prioritized_skills;
        const milestones = Array.from({ length: 6 }, (_, index) => {
          const focus = focuses[index % focuses.length];
          const label = weak ? 'Generic' : focus.name;
          const zh = input.profession.title === '软件工程师';
          return { title: zh ? `${label}练习 ${index + 1}` : `${label} exercise ${index + 1}`,
            objective: zh ? '完成一次练习。' : 'Complete a practice exercise.',
            action: zh ? `为${label}完成示例 ${index + 1}。` : `Use ${label} on example ${index + 1}.`,
            outcome: zh ? `记录检查 ${index + 1} 的结果。` : `Record the result of check ${index + 1}.`,
            estimated_minutes: 45, skill_keys: [focus.key], resource_ids: [], challenge_ids: [] };
        });
        return JSON.stringify({ milestones });
      } }]);
    }
    setupProvider();
    const plan = (id, language, status = 201, actor, consent = true) => request('/api/roadmaps', {
      method: 'POST', user: actor, status,
      body: { profession_slug: role.slug, language, ...(id && { resume_context: { resume_id: id, consent } }) },
    });
    await plan(engineering, 'en', 400, owner, false);
    await plan(engineering, 'en', 404, other);
    assert.equal(inputs.length, 0);
    const engineer = (await plan(engineering, 'en')).roadmap;
    setupProvider();
    const changer = (await plan(operations, 'zh-CN')).roadmap;
    assert.ok([engineer, changer].every(({ personalization, milestones }) =>
      personalization.status === 'ai' && milestones.length === 6));
    assert.equal(engineer.prioritized_skills[0].key, 'software design');
    assert.equal(engineer.prioritized_skills.find(({ key }) => key === 'automated testing').resume_evidence, 'described_use');
    assert.equal(changer.prioritized_skills.find(({ key }) => key === 'version control').resume_evidence, null);
    assert.equal(changer.prioritized_skills.find(({ key }) => key === 'software design').focus, 'bridge');
    assert.ok(changer.milestones.some(({ objective }) => objective.includes('协调或流程记录')));
    assert.notDeepEqual(inputs[0].resume_context, inputs[1].resume_context);
    assert.ok(!/fixture-private|Fixture Contact Name|测试身份|weekly report|库存数据/u.test(JSON.stringify(inputs)));
    const persisted = (await request('/api/roadmaps/' + engineer.id)).roadmap;
    assert.equal(persisted.resume_guidance, undefined);
    assert.deepEqual(persisted.prioritized_skills, engineer.prioritized_skills);
    assert.deepEqual((await request('/api/skills')).skills, []);

    weak = true;
    setupProvider();
    const fallback = (await plan(operations, 'en')).roadmap;
    assert.deepEqual(fallback.personalization, { status: 'fallback', reason: 'invalid_response' });
    assert.equal(fallback.milestones.length, 5);
    assert.ok(fallback.milestones.some(({ action }) => /reported coordination or workflow documentation/.test(action)));
    setupProvider();
    await plan(null, 'en');
    assert.equal(inputs.at(-1).resume_context, undefined);
    assert.ok(inputs.at(-1).prioritized_skills.every(({ resume_evidence }) => resume_evidence === undefined));
  } finally {
    resetGeminiStateForTests();
    if (server) await new Promise(resolve => server.close(resolve));
    await database.query('ROLLBACK');
    database.release();
  }
});
