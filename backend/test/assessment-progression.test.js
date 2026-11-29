import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIFE_STAGES, progressiveQuestions, PROGRESSIVE_QUESTION_SET, structuredQuestions, STRUCTURED_QUESTION_SET } from '../src/services/adaptive-assessment.js';
import { localizeBankQuestion } from '../src/services/assessment-language.js';
import { profileLifeStage, selectStructuredQuestion } from '../src/services/assessment-progression.js';
import { getQuestion, nextAdaptiveQuestion, reflectionKeywords, validateAnswers } from '../src/services/assessment.js';

function walk(lifeStage, choose, profileTopics, questionSet = PROGRESSIVE_QUESTION_SET) {
  let state = { answers: [], lifeStage, profileTopics, questionSet, version: 2 };
  const sequence = [];
  while (sequence.length < 25) {
    const question = nextAdaptiveQuestion(state);
    assert.ok(question);
    assert.ok(question.phases.includes(1 + Math.floor(sequence.length / 5)));
    const answer = choose(question, sequence.length);
    sequence.push(question);
    state.answers.push(...validateAnswers([{ question_id: question.id, ...answer }]));
    // Drafts round-trip through PostgreSQL JSON.
    state = JSON.parse(JSON.stringify(state));
  }
  assert.equal(nextAdaptiveQuestion(state), undefined);
  return sequence;
}

function choices(question, alternative, index) {
  const { options, type } = question;
  if (type === 'open_ended') {
    return { custom_answer: alternative
      ? '我没有经验，但是喜欢摄影，也会画插画。我不想编程。'
      : 'I repaired a loose handle. I like sharing stories but dislike programming.' };
  }
  if (type === 'multiple_choice') return { option_ids: options.slice(alternative ? -2 : 0, alternative ? undefined : 2).map(({ id }) => id) };
  if (type === 'yes_no_unsure' || type === 'preference_scale') {
    return { option_id: alternative ? 'unsure' : options[index % (options.length - 1)].id };
  }
  return { option_id: options[alternative ? options.length - 1 : 0].id };
}

test('five life stages and undecided users complete five phases and the same format mix in both languages', () => {
  assert.equal(progressiveQuestions.length, 130);
  assert.equal(new Set(progressiveQuestions.map(({ id }) => id)).size, 130);
  assert.equal(new Set(progressiveQuestions.map(({ text }) => text)).size, 130);
  for (const question of progressiveQuestions) {
    assert.ok(question.phases.length);
    const chinese = localizeBankQuestion(question, 'zh-CN');
    assert.match(chinese.text, /\p{Script=Han}/u);
    assert.ok(chinese.options.every(({ label }) => /\p{Script=Han}/u.test(label)));
    assert.deepEqual(chinese.options.map(({ id }) => id), question.options.map(({ id }) => id));
  }
  for (const lifeStage of [...LIFE_STAGES, undefined]) {
    const first = walk(lifeStage, (question, index) => choices(question, false, index), ['hands-on', 'storytelling']);
    const second = walk(lifeStage, (question, index) => choices(question, true, index));
    for (const sequence of [first, second]) {
      assert.equal(new Set(sequence.map(({ id }) => id)).size, 25);
      const formats = {};
      for (const { type } of sequence) formats[type] = (formats[type] ?? 0) + 1;
      assert.deepEqual(formats, { scenario: 7, multiple_choice: 6, yes_no_unsure: 5, preference_scale: 4, open_ended: 3 });
      assert.ok(sequence[0].id.startsWith('everyday-'));
      assert.ok(sequence.slice(0, 5).every(({ text }) => !/\b(?:employer|professional|career|manager)\b/i.test(text)));
    }
    assert.notDeepEqual(first.map(({ id }) => id), second.map(({ id }) => id));
  }
});

test('a mixed answer prompts a contextual clarification once, while old version 2 drafts keep their selection', () => {
  const answers = [];
  let mixedSignal;
  const sequence = walk('school', (question) => {
    const { options, type } = question;
    const choice = type === 'open_ended' ? { custom_answer: 'I like drawing sketches.' }
      : options.some(({ id }) => id === 'low') ? { option_id: 'low' }
        : options.some(({ id }) => id === 'no') ? { option_id: 'no' }
          : { option_id: options.find(({ weights }) => weights.research > 0 || weights.autonomy > 0)?.id ?? options[0].id };
    if (question.clarifies) mixedSignal = question.clarifies;
    answers.push({ question_id: question.id, ...choice });
    return choice;
  });
  assert.ok(mixedSignal);
  const clarifications = sequence.filter(({ clarifies }) => clarifies);
  assert.equal(new Set(clarifications.map(({ clarifies }) => clarifies)).size, clarifications.length);
  const firstClarification = sequence.findIndex(({ clarifies }) => clarifies);
  const clarified = sequence[firstClarification].clarifies;
  assert.ok(answers.slice(0, firstClarification).some(({ option_id, question_id }) =>
    ['no', 'low'].includes(option_id) && getQuestion(question_id).focus.includes(clarified)));
  assert.equal(nextAdaptiveQuestion({ version: 2, answers: [] }).id, 'v2-bank-int-10');
});

test('profile hints recognize explicit statuses and custom-answer keywords respect uncertainty and negation', () => {
  assert.equal(profileLifeStage({ current_status: '大学生' }), 'university');
  assert.equal(profileLifeStage({ current_status: 'career_changer' }), 'career_changer');
  assert.equal(profileLifeStage({ current_status: 'undecided' }), undefined);
  assert.deepEqual(reflectionKeywords('I like bus maps and spreadsheets but dislike coding.'), ['analytics']);
  assert.deepEqual(reflectionKeywords('我没有预算但喜欢摄影。我不想编程。'), ['visual-design']);
  assert.deepEqual(reflectionKeywords('I am unsure about teaching. 我不确定是否喜欢写作。'), []);
  const choose = (question, index) => choices(question, false, index);
  assert.notDeepEqual(walk('school', choose, ['visual-design']).map(({ id }) => id), walk('school', choose).map(({ id }) => id));
});

test('new drafts complete the enforced five phases for every life stage in English and Simplified Chinese', () => {
  const opening = ['about-you', 'free-time-interests', 'curious-', '-by-choice', 'comes-naturally'];
  const formatsByPhase = [
    'multiple_choice multiple_choice yes_no_unsure preference_scale open_ended',
    'multiple_choice yes_no_unsure preference_scale multiple_choice open_ended',
    'scenario scenario yes_no_unsure scenario scenario',
    'scenario preference_scale multiple_choice yes_no_unsure scenario',
    'preference_scale multiple_choice yes_no_unsure scenario open_ended',
  ];
  const scenarioByStage = new Map([
    ['school', 'school-club'], ['university', 'university-swap'], ['graduate', 'graduate-taster'],
    ['working', 'working-small-change'], ['career_changer', 'changer-short-visit'], [undefined, 'open-workshop'],
  ]);
  const bank = [...progressiveQuestions, ...structuredQuestions];
  for (const key of ['id', 'text']) assert.equal(new Set(bank.map((question) => question[key])).size, bank.length);
  for (const [stage, scenario] of scenarioByStage) {
    const runs = [false, true].map((alternative) => walk(stage, (question, index) => choices(question, alternative, index),
      alternative ? ['analytics', 'visual-design'] : ['hands-on', 'storytelling'], STRUCTURED_QUESTION_SET));
    for (const [index, sequence] of runs.entries()) {
      assert.equal(new Set(sequence.map(({ id }) => id)).size, 25);
      assert.equal(sequence[10].id, 'everyday-' + scenario);
      assert.deepEqual(sequence.map(({ type }) => type), formatsByPhase.join(' ').split(' '));
      for (const [position, pattern] of opening.entries()) assert.ok(sequence[position].id.includes(pattern));
      assert.ok(sequence.slice(0, 5).every(({ text }) =>
        !/^(?:if|you (?:get|arrive)|someone |suppose|imagine)|\b(?:employer|professional|career|manager)\b/iu.test(text)));
      const locale = index === 0 ? 'en' : 'zh-CN';
      for (const question of sequence) {
        const localized = localizeBankQuestion(question, locale);
        assert.equal(localized.id, question.id);
        assert.deepEqual(localized.options.map(({ id }) => id), question.options.map(({ id }) => id));
        if (locale === 'zh-CN') {
          assert.match(localized.text, /\p{Script=Han}/u);
          assert.ok(localized.options.every(({ label }) => /\p{Script=Han}/u.test(label)));
        } else assert.equal(localized.text, question.text);
      }
    }
    assert.notDeepEqual(runs[0].slice(11, 15).map(({ id }) => id), runs[1].slice(11, 15).map(({ id }) => id));
  }
});

test('early selection rejects even a high-relevance scenario tagged and named for the opening', () => {
  const state = { answers: [], version: 2, questionSet: STRUCTURED_QUESTION_SET, profileTopics: ['analytics'] };
  const opening = structuredQuestions.find(({ id }) => id === 'everyday-about-you');
  const mistaggedScenario = { ...opening, type: 'scenario' };
  const mistaggedMultipleChoice = { ...opening, id: 'unexpected-opening' };
  assert.equal(selectStructuredQuestion(state, [mistaggedScenario, mistaggedMultipleChoice], structuredQuestions,
    getQuestion, reflectionKeywords), opening);
  assert.equal(nextAdaptiveQuestion({ ...state, questionSet: PROGRESSIVE_QUESTION_SET }).id, 'everyday-free-hour');
});
