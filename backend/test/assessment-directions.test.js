import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, test } from 'node:test';
import { createApp } from '../src/app.js';
import pool from '../src/db/pool.js';
import { DIRECTION_QUESTION_SET, LIFE_STAGES, STRUCTURED_QUESTION_SET } from '../src/services/adaptive-assessment.js';
import { resetGeminiStateForTests, setAiProvidersForTests } from '../src/services/ai-service.js';
import { collectSignals, evaluateAnswers, getQuestion, loadActiveCareers, nextAdaptiveQuestion, validateAnswers } from '../src/services/assessment.js';
import { reflectionDirectionFields } from '../src/services/assessment-directions.js';
import { createAccessToken } from '../src/services/auth.js';

const profiles = [
  ['software', 'Technology & AI', 'en', ['coding', 'technology', 'testing', 'troubleshooting', 'autonomy'],
    'I like coding small tools and testing software. I look for errors when an app breaks.'],
  ['visual design', 'Art & Design', 'zh-CN', ['visual-design', 'typography', 'creativity', 'prototyping'],
    '我喜欢画画和视觉设计。我最近尝试了两种排版并比较了效果。'],
  ['legal research', 'Law & Legal', 'en', ['legal-research', 'investigation', 'policy', 'documentation', 'research'],
    'I read about law and court cases. I enjoy comparing arguments and checking which facts support them.'],
  ['health education', 'Medicine & Healthcare', 'zh-CN', ['health-education', 'healthcare', 'science', 'research', 'education'],
    '我对公共卫生和健康科普感兴趣，喜欢核对健康宣传资料的来源。'],
  ['mental health', 'Psychology & Mental Health', 'en', ['psychology', 'empathy', 'active-listening', 'people'],
    'I read about psychology and mental health. I want to learn how people make decisions and what helps them feel heard.'],
  ['financial planning', 'Business & Finance', 'zh-CN', ['finance', 'financial-modeling', 'analytics', 'planning', 'organization'],
    '我想了解财务和会计。我喜欢比较不同预算方案的影响。'],
  ['teaching', 'Education & Research', 'en', ['education', 'instructional-design', 'communication', 'organization'],
    'I enjoy teaching and making lesson plans. I try explaining the same idea with different examples.'],
  ['spatial engineering', 'Engineering & Architecture', 'zh-CN', ['spatial-design', 'technical-drawing', 'materials', 'mechanical-design', 'hands-on'],
    '我喜欢看建筑平面图，想试试用工程方法比较两种空间布局。'],
  ['journalism', 'Media & Communication', 'en', ['reporting', 'interviewing', 'editing', 'writing', 'storytelling'],
    'I enjoy journalism and making podcasts. I would like to interview people about local stories.'],
  ['conservation', 'Environment & Social Impact', 'zh-CN', ['ecology', 'field-research', 'sustainability', 'science', 'public-service'],
    '我关注生态和野生动物，想记录本地绿地的变化，也想了解环保项目。'],
];

const expectedProfessions = {
  software: /software|mobile|embedded/,
  'visual design': /graphic-designer|illustrator|visual/,
  'legal research': /paralegal|law-librarian|legal|patent/,
  'health education': /public-health-educator/,
  'mental health': /counselor|psycholog|social-worker|peer-support/,
  'financial planning': /financial|accountant|investment/,
  teaching: /teach|instructor|curriculum/,
  'spatial engineering': /architect|bim|civil-engineer|drafter/,
  journalism: /journalist|reporter|news-editor/,
  conservation: /environment|fisheries|conservation|ecolog/,
};

function choose(question, field, tags, reflection) {
  if (question.type === 'open_ended') return { custom_answer: reflection };
  if (question.type === 'yes_no_unsure') {
    return { option_id: question.focus.some((tag) => tags.includes(tag)) ? 'yes' : 'unsure' };
  }
  if (question.type === 'preference_scale') {
    return { option_id: question.focus.some((tag) => tags.includes(tag)) ? 'high' : 'low' };
  }
  const scores = question.options.map((option) => ({
    id: option.id, weight: (option.fieldWeights?.[field] ?? 0) * 5 +
      tags.reduce((total, tag, i) => total + (option.weights?.[tag] ?? 0) * (tags.length - i), 0),
  })).sort((a, b) => b.weight - a.weight);
  const selected = scores[0].weight ? scores[0].id
    : question.options.find(({ id }) => ['none', 'unsure'].includes(id))?.id;
  if (!selected && question.allows_custom_answer) return { custom_answer: reflection };
  return { option_id: selected ?? scores[0].id };
}

function walk(profile, questionSet, { lifeStage = 'university', questionExposure = {} } = {}) {
  const [, field, , tags, reflection] = profile;
  const state = { version: 2, lifeStage, questionExposure, questionSet, answers: [] };
  const sequence = [];
  while (sequence.length < 25) {
    const question = nextAdaptiveQuestion(state);
    assert.ok(question, 'Missing question at position ' + (sequence.length + 1));
    assert.ok(question.phases.includes(1 + Math.floor(sequence.length / 5)));
    assert.ok(!sequence.includes(question.id));
    sequence.push(question.id);
    const answer = choose(question, field, tags, reflection);
    state.answers.push(...validateAnswers([{ question_id: question.id, ...answer }]));
  }
  assert.equal(nextAdaptiveQuestion(state), undefined);
  return { sequence, answers: state.answers };
}

function overlap(left, right) {
  const ids = new Set(right);
  return left.filter((id) => ids.has(id)).length;
}

test('new 25-question drafts branch by interest, clarify uncertainty, and rotate a retake without random selection', () => {
  const counts = { multiple_choice: 6, yes_no_unsure: 5, preference_scale: 4, open_ended: 3, scenario: 7 };
  for (const lifeStage of [...LIFE_STAGES, undefined]) {
    for (const profile of profiles) {
      const first = walk(profile, DIRECTION_QUESTION_SET, { lifeStage });
      const exposure = Object.fromEntries(first.sequence.map((id) => [id, 1]));
      const repeat = walk(profile, DIRECTION_QUESTION_SET, { lifeStage, questionExposure: exposure });
      const actual = {};
      for (const id of first.sequence) {
        const { type } = getQuestion(id);
        actual[type] = (actual[type] ?? 0) + 1;
      }
      assert.deepEqual(actual, counts);
      assert.deepEqual(walk(profile, DIRECTION_QUESTION_SET, { lifeStage }), first);
      assert.ok(overlap(first.sequence, repeat.sequence) < 22, profile[0]);
      assert.match(first.sequence[11], /^direction-try-/);
      assert.equal(getQuestion(first.sequence[11]).directionField, profile[1], profile[0]);
    }
  }
  const state = { version: 2, questionSet: DIRECTION_QUESTION_SET, answers: [] };
  const first = nextAdaptiveQuestion(state);
  const rerun = nextAdaptiveQuestion({ ...state, questionExposure: { [first.id]: 1 } });
  assert.notEqual(first.id, rerun.id);
  const uncertain = walk(['uncertain', '', 'en', [], 'I am unsure what I want to explore.'], DIRECTION_QUESTION_SET);
  assert.equal(getQuestion(uncertain.sequence[11]).directionField, undefined);
  for (const field of ['Technology & AI', 'Art & Design']) {
    const option = first.options.find(({ fieldWeights }) => fieldWeights?.[field]);
    assert.equal(nextAdaptiveQuestion({ ...state, answers: [
      { question_id: first.id, option_id: option.id }, ...uncertain.answers.slice(1, 11),
    ] }).directionField, field);
  }
  assert.ok(uncertain.sequence.some((id) => getQuestion(id).clarifies));
  assert.deepEqual(reflectionDirectionFields('I dislike coding. 我不想学法律。不过我想了解生态。'), ['Environment & Social Impact']);
});

async function completeAssessment(request, started, profile, answerFields = choose) {
  const [, field, , tags, reflection] = profile;
  const { language } = started;
  const sequence = [];
  let current = started;
  const formats = {};
  while (!current.complete) {
    const { question, progress, question_phase: phase } = current;
    assert.equal(question.source, 'bank');
    assert.equal(progress.target, 25);
    assert.equal(progress.answered, sequence.length);
    assert.equal(phase, ['getting_to_know_you', 'thinking', 'strengths', 'values', 'next_steps'][Math.floor(sequence.length / 5)]);
    if (language === 'zh-CN') {
      assert.match(question.text, /\p{Script=Han}/u);
      assert.ok(question.options.every(({ label: option }) => /\p{Script=Han}/u.test(option)));
    }
    formats[question.type] = (formats[question.type] ?? 0) + 1;
    sequence.push(question.id);
    current = await request('/api/assessment/answer', { assessment_id: started.assessment_id,
      question_id: question.id, ...answerFields(getQuestion(question.id), field, tags, reflection) });
    if (sequence.length === 12) {
      assert.deepEqual((await request('/api/assessment/' + started.assessment_id)).question, current.question);
    }
  }
  assert.deepEqual(formats, { multiple_choice: 6, yes_no_unsure: 5, preference_scale: 4, open_ended: 3, scenario: 7 });
  assert.equal(new Set(sequence).size, 25);
  return { sequence, result: current.result };
}

after(() => pool.end());

test('the final Career Test answer sends evidence to OpenRouter and saves validated AI or explicit fallback', {
  skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1',
}, async (t) => {
  const primary = 'deepseek/deepseek-v4.1-flash';
  const backup = 'minimax/minimax-m3.1-flash';
  const settings = {
    AI_PRIMARY_PROVIDER: 'openrouter', AI_SECONDARY_PROVIDER: '', AI_LOCAL_UNLIMITED: 'false',
    AI_GUEST_STAGE_ATTEMPTS: '2', AI_MIN_REQUEST_INTERVAL_MS: '0',
    OPENROUTER_API_KEY: 'synthetic-test-key', OPENROUTER_ALLOW_PAID_MODELS: 'true',
    OPENROUTER_MODEL: primary, OPENROUTER_FALLBACK_MODEL: backup,
    OPENROUTER_DAILY_REQUEST_LIMIT: '50', OPENROUTER_DAILY_SPEND_LIMIT_MICROS: '100000',
    OPENROUTER_MAX_INPUT_COST_MICROS_PER_MILLION: '200000',
    OPENROUTER_MAX_OUTPUT_COST_MICROS_PER_MILLION: '800000',
  };
  const previousSettings = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    resetGeminiStateForTests();
    for (const [key, value] of Object.entries(previousSettings)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  const db = await pool.connect();
  await db.query('BEGIN');
  t.after(async () => { await db.query('ROLLBACK'); db.release(); });
  await db.query('CREATE TEMP TABLE openrouter_ai_daily_usage (LIKE public.openrouter_ai_daily_usage INCLUDING ALL)');
  await db.query('CREATE TEMP TABLE openrouter_ai_attempts (LIKE public.openrouter_ai_attempts INCLUDING ALL)');
  t.mock.method(pool, 'query', db.query.bind(db));
  const server = createApp(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const localFetch = globalThis.fetch;
  let outbound = [];
  let mode;
  const warnings = t.mock.method(console, 'warn', () => {});
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const endpoint = new URL(url);
    if (endpoint.origin === origin) return localFetch(url, options);
    assert.equal(endpoint.href, 'https://openrouter.ai/api/v1/chat/completions');
    const payload = JSON.parse(options.body);
    outbound.push(payload);
    const input = JSON.parse(payload.messages[1].content.split('\n').at(-1));
    if (mode === 'backup' && payload.model === primary) return new Response(null, { status: 503 });
    const selected = input.ranking_options
      .filter(({ direction }) => direction === (input.answers.some(({ custom_answer }) => /law and court/.test(custom_answer))
        ? 'Law & Legal' : 'Technology & AI')).slice(-2).reverse();
    const valid = {
      overview: 'Try comparing results from two small software tests.',
      strengths: Object.keys(input.strength_evidence).slice(0, 1),
      skills_to_develop: ['Write a reproducible test', 'Record unexpected results'],
      roadmap: [1, 2, 3].map((step) => ({
        phase: 'Step ' + step, action: 'Run a small test.', outcome: 'Save a note with the result.',
      })),
      profession_explanations: selected.map((option) => rankingFixture(input, option)),
    };
    if (mode === 'wrong_role') valid.profession_explanations[0].slug = 'fabricated-role';
    if (mode === 'wrong_specialization') valid.profession_explanations[0].specialization_ids = ['specialization-999'];
    if (mode === 'wrong_requirement') valid.profession_explanations[0].requirement_ids = ['skill-999'];
    if (mode === 'missing_field') delete valid.profession_explanations[0].uncertainty;
    if (mode === 'missing_evidence') valid.profession_explanations[0].evidence_ids = [];
    if (mode === 'wrong_evidence') valid.profession_explanations[0].evidence_ids = ['private-synthetic-invalid-citation'];
    const content = mode === 'invalid' && payload.model === primary ? '{'
      : mode === 'invalid' ? JSON.stringify({ ...valid, roadmap: [] })
      : mode === 'fenced' ? '\n```json\n' + JSON.stringify(valid) + '\n```\n' : JSON.stringify(valid);
    const finish = mode === 'truncated' ? 'length' : 'stop';
    return Response.json({ model: payload.model, choices: [{ finish_reason: finish, message: { content } }],
      usage: { prompt_tokens: 1000, completion_tokens: 200, cost: 0.0001 } });
  });

  const ranked = [];
  for (const scenario of [
    { mode: 'success', attempted: [primary], model: primary },
    { mode: 'success', attempted: [primary], model: primary },
    { mode: 'success', attempted: [primary], model: primary, profile: profiles[2] },
    { mode: 'fenced', attempted: [primary], model: primary },
    { mode: 'backup', attempted: [primary, backup], model: backup },
    { mode: 'invalid', attempted: [primary, backup], stages: ['json_parse', 'schema'] },
    { mode: 'wrong_role', attempted: [primary, backup], stages: ['profession_catalog', 'profession_catalog'] },
    { mode: 'wrong_specialization', attempted: [primary, backup], stages: ['profession_catalog', 'profession_catalog'] },
    { mode: 'wrong_requirement', attempted: [primary, backup], stages: ['profession_catalog', 'profession_catalog'] },
    { mode: 'missing_field', attempted: [primary, backup], stages: ['schema', 'schema'] },
    { mode: 'missing_evidence', attempted: [primary, backup], stages: ['answer_evidence', 'answer_evidence'] },
    { mode: 'wrong_evidence', attempted: [primary, backup], stages: ['answer_evidence', 'answer_evidence'] },
    { mode: 'truncated', attempted: [primary, backup], stages: ['missing_content', 'missing_content'] },
  ]) {
    resetGeminiStateForTests();
    mode = scenario.mode;
    outbound = [];
    warnings.mock.resetCalls();
    const submitted = [];
    const shownQuestions = new Map();
    let token;
    async function request(path, body, status = 200) {
      if (path.endsWith('/answer')) {
        assert.equal(outbound.length, 0, 'No provider call should precede the final answer');
        submitted.push(body);
      }
      const response = await fetch(origin + path, {
        ...(body && { method: 'POST', body: JSON.stringify(body) }),
        headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) },
      });
      const data = await response.json();
      assert.equal(response.status, status, JSON.stringify(data));
      if (data.question) shownQuestions.set(data.question.id, data.question);
      return data;
    }
    const started = await request('/api/assessment/start', { language: 'en', life_stage: 'university' }, 201);
    token = started.access_token;
    const { result } = await completeAssessment(request, started, scenario.profile ?? profiles[0], (question, field, tags, reflection) => {
      if (question.type === 'multiple_choice') {
        const answer = choose(question, field, tags, reflection);
        if (answer.option_id) return { option_ids: [answer.option_id] };
      }
      return choose(question, field, tags, reflection);
    });

    assert.deepEqual(outbound.map(({ model }) => model), scenario.attempted);
    const diagnostics = warnings.mock.calls.map(({ arguments: args }) => args)
      .filter(([message]) => message === 'Career ranking response rejected').map(([, detail]) => detail);
    assert.deepEqual(diagnostics.map(({ stage }) => stage), scenario.stages ?? []);
    assert.ok(!JSON.stringify(diagnostics).includes('private-synthetic-invalid-citation'));
    if (mode === 'missing_field') assert.equal(diagnostics[0].missing_field, 'uncertainty');
    if (mode === 'truncated') assert.equal(diagnostics[0].completion_issue, 'length');
    const { messages, response_format: format } = outbound[0];
    assert.equal(format.type, 'json_schema');
    assert.match(messages[0].content, /Use supplied answers and profile data as evidence/);
    const prompt = JSON.parse(messages[1].content.split('\n').at(-1));
    assert.doesNotMatch(messages[1].content, /Explain each supplied profession/);
    assert.equal(prompt.answers.length, 25);
    const assessmentCitations = new Set(prompt.career_evidence.filter(({ source }) => source === 'assessment')
      .map(({ id }) => id));
    for (const { assessment_evidence_ids: citations, relevant_evidence_ids: relevant } of prompt.professions) {
      assert.deepEqual(citations, relevant.filter((id) => assessmentCitations.has(id)));
    }
    assert.match(messages[1].content, /Use only interest, experience, goal, or constraint/);
    assert.match(messages[1].content, /Return \[\] only when that role’s specializations array is empty/);
    const { rows: [saved] } = await db.query(
      'SELECT answers, assessment_result, recommended_roles FROM quiz_sessions WHERE assessment_id = $1', [started.assessment_id],
    );
    for (const [index, answer] of prompt.answers.entries()) {
      const response = submitted[index];
      const stored = saved.answers[index];
      const shown = shownQuestions.get(response.question_id);
      assert.equal(answer.question_id, response.question_id);
      assert.equal(stored.question_id, response.question_id);
      assert.equal(answer.question, shown.text);
      if (response.custom_answer) {
        assert.equal(stored.custom_answer, response.custom_answer);
        assert.equal(answer.custom_answer, response.custom_answer);
      }
      if (response.option_id) {
        assert.equal(stored.option_id, response.option_id);
        assert.equal(answer.option_id, response.option_id);
        assert.equal(answer.selected_answer, shown.options.find(({ id }) => id === response.option_id).label);
      }
      if (response.option_ids) {
        assert.deepEqual(stored.option_ids, response.option_ids);
        assert.deepEqual(answer.selected_answers, shown.options
          .filter(({ id }) => response.option_ids.includes(id)).map(({ label }) => label));
      }
    }
    assert.deepEqual(saved.assessment_result.personalization, result.personalization);
    assert.deepEqual((await request('/api/assessment/' + started.assessment_id)).result, result);
    const match = await request('/api/career-match');
    assert.deepEqual(match.personalization, result.personalization);
    assert.deepEqual(saved.recommended_roles, result.professions);
    const baseline = evaluateAnswers(saved.answers, await loadActiveCareers(db)).recommendations;
    assert.ok([...result.professions, ...result.directions, ...result.specializations]
      .every(({ match_percent }) => match_percent <= 95));
    if (scenario.model) {
      assert.equal(result.personalization.status, 'ai');
      assert.equal(result.personalization.provider, 'openrouter');
      assert.equal(result.personalization.model, scenario.model);
      assert.equal(result.personalization.ranking_source, 'ai');
      const professions = result.professions.map(({ slug }) => slug);
      assert.deepEqual(professions, prompt.ranking_options
        .filter(({ direction }) => direction === (scenario.profile ?? profiles[0])[1]).slice(-2).reverse().map(({ slug }) => slug));
      assert.notDeepEqual(professions, baseline.professions.slice(0, professions.length).map(({ slug }) => slug));
      const scores = result.professions.map(({ match_percent }) => match_percent);
      assert.deepEqual(scores, scores.toSorted((left, right) => right - left));
      for (const { profession_slug: slug, match_percent } of [...result.directions, ...result.specializations]) {
        assert.equal(match_percent, result.professions.find((role) => role.slug === slug).match_percent);
      }
      assert.ok(result.directions.every(({ profession_slug: slug }) => professions.includes(slug)));
      assert.ok(result.specializations.length && result.specializations.every(({ name, profession_slug: slug }) =>
        result.professions.find((role) => role.slug === slug).market_pulse.specializations.includes(name)));
      for (const { slug, ai_analysis: analysis } of result.professions) {
        const options = prompt.ranking_options.find((item) => item.slug === slug);
        assert.ok(analysis.evidence.length && analysis.evidence.every(({ id, source }) =>
          source === 'assessment' && saved.answers.some(({ question_id }) => id.startsWith(question_id + ':'))));
        assert.deepEqual(analysis.requirements, options.requirements.slice(0, 1));
        assert.deepEqual(analysis.skill_gaps, options.skill_gaps.slice(0, 1));
        assert.ok(analysis.uncertainty && analysis.next_step);
      }
      ranked.push({ prompt, professions });
    } else {
      assert.equal(result.personalization.status, 'fallback');
      assert.equal(result.personalization.reason, 'invalid_response');
      assert.equal(result.personalization.ranking_source, 'deterministic');
      assert.deepEqual(result.directions, baseline.directions);
      assert.deepEqual(result.specializations, baseline.specializations);
      assert.deepEqual(result.professions.map(({ slug }) => slug), baseline.professions.map(({ slug }) => slug));
      assert.deepEqual(result.personalization.roadmap, []);
      assert.ok(result.professions.every(({ ai_explanation, ai_analysis }) => !ai_explanation && !ai_analysis));
    }
  }
  assert.deepEqual(ranked[0], ranked[1]);
  assert.notDeepEqual(ranked[0].professions, ranked[2].professions);
});

function rankingFixture(input, option) {
  const role = input.professions.find(({ slug }) => slug === option.slug);
  const evidence = input.career_evidence.find(({ id, source }) =>
    source === 'assessment' && role.relevant_evidence_ids.includes(id));
  return {
    slug: option.slug, direction: option.direction,
    explanation: `Your answer points to an activity to explore in ${role.title}, using ${option.requirements[0].name} as a starting point.`,
    evidence_ids: [evidence.id], requirement_ids: [option.requirements[0].id],
    specialization_ids: option.specializations.slice(0, 1).map(({ id }) => id),
    skill_gap_keys: option.skill_gaps.slice(0, 1).map(({ key }) => key),
    difficulty: 'Choose an introductory example.', next_step: 'Record what you learned in a short note.',
    uncertainty: 'Check whether you would enjoy doing the task regularly.',
  };
}

test('ten contrasting profiles through the assessment API and Career Match use the entire seeded catalog', {
  skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1',
}, async (t) => {
  const db = await pool.connect();
  await db.query('BEGIN');
  t.after(async () => { await db.query('ROLLBACK'); db.release(); });
  const server = createApp(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  setAiProvidersForTests([]);
  t.after(resetGeminiStateForTests);
  const roles = await loadActiveCareers(db);
  assert.ok(roles.length >= 300);
  const baseline = [];
  const revised = [];
  t.diagnostic('Seeded active catalog: ' + roles.length + ' professions');

  for (const profile of profiles) {
    const [label, field, language] = profile;
    let token;
    if (language === 'en') {
      const { rows: [owner] } = await db.query(
        "INSERT INTO users (display_name, background, is_guest) VALUES ('Synthetic assessment profile', '', FALSE) RETURNING id, is_guest",
      );
      token = createAccessToken(owner);
    }
    async function request(path, body, status = 200) {
      const response = await fetch('http://127.0.0.1:' + server.address().port + path, {
        ...(body && { method: 'POST', body: JSON.stringify(body) }),
        headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) },
      });
      const data = await response.json();
      assert.equal(response.status, status, JSON.stringify(data));
      return data;
    }
    const before = walk(profile, STRUCTURED_QUESTION_SET);
    baseline.push(before);
    const previous = evaluateAnswers(before.answers, roles, language);
    const started = await request('/api/assessment/start', { language, life_stage: 'university' }, 201);
    token ??= started.access_token;
    const { sequence, result } = await completeAssessment(request, started, profile);
    revised.push({ sequence, result });
    const { directions, specializations, professions, trait_scores: traits, personalization } = result;
    assert.equal(professions[0].market_pulse.career_field, field, label);
    assert.ok(professions.slice(0, 3).some(({ slug }) => expectedProfessions[label].test(slug)),
      label + ': ' + professions.map(({ slug }) => slug).join(', '));
    assert.ok(professions.slice(0, 3).some((role) => role.analysis.evidence.length && role.analysis.skill_gaps.length && role.analysis.next_step));
    assert.equal(personalization.reason, 'not_configured');
    assert.ok(professions.every((role) => !role.ai_explanation && !role.ai_analysis));
    assert.equal(directions.length, 3);
    assert.equal(specializations.length, 5);
    const saved = await request('/api/career-match');
    assert.equal(saved.assessment_session_id, result.session_id);
    assert.deepEqual(saved.professions.map(({ id }) => id), professions.map(({ id }) => id));
    if (language === 'en') {
      const refreshed = await request('/api/career-match/refresh', { language });
      assert.deepEqual(refreshed.professions.map(({ id }) => id), professions.map(({ id }) => id));
      assert.deepEqual(refreshed.trait_scores, traits);
    }
    if (label === 'software') {
      setAiProvidersForTests([{ id: 'openrouter', model: 'synthetic-evidence-fixture', async generate({ contents }) {
        const input = JSON.parse(contents.split('\n').at(-1));
        const [first, second] = input.professions;
        assert.ok(first.relevant_evidence_ids.length);
        const unrelated = input.career_evidence.find(({ id }) => !second.relevant_evidence_ids.includes(id));
        assert.ok(unrelated);
        return JSON.stringify({
          overview: 'The activity choices show interest in testing small tools.',
          strengths: [],
          skills_to_develop: ['Write a small test', 'Document the results'],
          roadmap: Array.from({ length: 3 }, (_, i) => ({
            phase: String(i + 1), action: 'Try a small test.', outcome: 'Keep a note of the result.',
          })),
          profession_explanations: [
            rankingFixture(input, input.ranking_options.find(({ slug }) => slug === first.slug)),
            { ...rankingFixture(input, input.ranking_options.find(({ slug }) => slug === second.slug)),
              evidence_ids: [unrelated.id] },
          ],
        });
      } }]);
      const mockAi = await request('/api/career-match/refresh', { language });
      assert.equal(mockAi.personalization.status, 'fallback');
      assert.equal(mockAi.personalization.reason, 'invalid_response');
      assert.deepEqual(mockAi.professions.map(({ id }) => id), professions.map(({ id }) => id));
      assert.equal(mockAi.professions[1].ai_analysis, undefined);
      assert.equal(mockAi.professions[0].ai_analysis, undefined);
      setAiProvidersForTests([]);
    }
    const retake = await request('/api/assessment/start', { language, life_stage: 'university' }, 201);
    assert.notEqual(retake.assessment_id, started.assessment_id);
    assert.notEqual(retake.question.id, started.question.id);
    assert.equal((await request('/api/career-match')).assessment_session_id, result.session_id);
    if (label === 'software') {
      const legalProfile = profiles.find(([name]) => name === 'legal research');
      const { result: secondResult } = await completeAssessment(request, retake, legalProfile);
      const latest = await request('/api/career-match');
      assert.equal(latest.assessment_session_id, secondResult.session_id);
      assert.equal(latest.professions[0].market_pulse.career_field, legalProfile[1]);
      assert.notDeepEqual(latest.trait_scores, traits);
      const original = await request('/api/assessment/' + started.assessment_id);
      assert.deepEqual(original.result, result);
    }
    t.diagnostic(JSON.stringify({ label, language, expectedField: field, sharedWithPreviousSelector: overlap(before.sequence, sequence),
      oldTraits: previous.trait_scores, traits, oldTop: previous.recommendations.professions.slice(0, 3).map(({ slug }) => slug),
      top: professions.slice(0, 3).map(({ slug }) => slug), direction: directions[0].name, specialization: specializations[0].name }));
  }

  const averageOverlap = (runs) => {
    const pairs = runs.flatMap(({ sequence }, i) => runs.slice(i + 1).map((other) => overlap(sequence, other.sequence)));
    return pairs.reduce((sum, value) => sum + value, 0) / pairs.length;
  };
  assert.ok(averageOverlap(revised) < averageOverlap(baseline) - 2);
  assert.equal(new Set(revised.map(({ result }) => result.professions[0].slug)).size, profiles.length);
  assert.ok(new Set(revised.map(({ result }) => JSON.stringify(result.trait_scores))).size >= 9);
  t.diagnostic('Average shared question IDs across pairs: ' + averageOverlap(baseline).toFixed(2) + ' to ' +
    averageOverlap(revised).toFixed(2) + ' out of 25');
});

test('an unsure answer alone supplies no positive evidence and unsupported matches score zero', () => {
  const question = nextAdaptiveQuestion({ version: 2, answers: [], questionSet: DIRECTION_QUESTION_SET });
  const answers = [{ question_id: question.id, option_id: 'unsure' }];
  assert.deepEqual(collectSignals(answers), { fields: {}, tags: {} });
  const role = { id: 1, slug: 'seeded-role', title: 'Seeded role', market_pulse: { career_field: 'Art & Design' }, tags: ['visual-design'] };
  const score = evaluateAnswers(answers, [role]).recommendations.professions[0];
  assert.equal(score.match_percent, 0);
  assert.match(score.reason, /limited direct evidence/);
});
