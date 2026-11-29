import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adaptiveQuestions, LIFE_STAGES } from '../src/services/adaptive-assessment.js';
import { collectSignals, nextAdaptiveQuestion, scoringKeywords, validateAnswers } from '../src/services/assessment.js';
import { localizeBankQuestion } from '../src/services/assessment-language.js';

const expected = { scenario: 7, multiple_choice: 6, yes_no_unsure: 5, preference_scale: 4, open_ended: 3 };

test('bilingual question bank supports five life stages and contrasting answers', () => {
  assert.equal(adaptiveQuestions.length, 135);
  assert.equal(new Set(adaptiveQuestions.map(({ id }) => id)).size, 135);
  assert.equal(new Set(adaptiveQuestions.map(({ text }) => text)).size, 135);
  for (const question of adaptiveQuestions) {
    const chinese = localizeBankQuestion(question, 'zh-CN');
    assert.match(chinese.text, /\p{Script=Han}/u);
    assert.deepEqual(chinese.options.map(({ id }) => id), question.options.map(({ id }) => id));
    assert.ok(chinese.options.every(({ label }) => /\p{Script=Han}/u.test(label)));
  }

  const finish = (lifeStage, alternative) => {
    const state = { answers: [], lifeStage, version: 2 };
    const counts = {};
    while (state.answers.length < 25) {
      const question = nextAdaptiveQuestion(state);
      counts[question.type] = (counts[question.type] ?? 0) + 1;
      const answer = question.type === 'open_ended'
        ? { custom_answer: alternative ? '我喜欢摄影。我从不编程。' : 'I enjoy data and teaching. I dislike writing.' }
        : question.type === 'multiple_choice' ? { option_ids: question.options.slice(alternative ? -2 : 0, alternative ? undefined : 2).map(({ id }) => id) }
          : { option_id: question.options.at(alternative ? -1 : 0).id };
      state.answers.push(...validateAnswers([{ question_id: question.id, ...answer }]));
    }
    assert.deepEqual(counts, expected);
    assert.equal(nextAdaptiveQuestion(state), undefined);
    assert.equal(new Set(state.answers.map(({ question_id }) => question_id)).size, 25);
    return state.answers;
  };
  for (const stage of LIFE_STAGES) {
    const first = finish(stage, false);
    const second = finish(stage, true);
    assert.notDeepEqual(first.map(({ question_id }) => question_id), second.map(({ question_id }) => question_id));
    assert.notDeepEqual(collectSignals(first), collectSignals(second));
    const reflection = second.find(({ custom_answer }) => custom_answer);
    assert.deepEqual(scoringKeywords(reflection), ['creativity', 'visual-design']);
  }
  assert.notDeepEqual(finish('school', false), finish('career_changer', false));
});

test('answer validation rejects mixed inputs and duplicate selections, and uncertainty adds no ranking weight', () => {
  const multiple = adaptiveQuestions.find(({ type }) => type === 'multiple_choice');
  const open = adaptiveQuestions.find(({ type }) => type === 'open_ended');
  const closed = adaptiveQuestions.find(({ type }) => type === 'yes_no_unsure');
  const [first, second] = multiple.options;
  assert.throws(() => validateAnswers([{ question_id: multiple.id, option_ids: [first.id, first.id] }]), /distinct/);
  assert.throws(() => validateAnswers([{ question_id: multiple.id, option_ids: [first.id], custom_answer: 'text' }]), /either/);
  assert.throws(() => validateAnswers([{ question_id: open.id, option_id: 'yes' }]), /Invalid option/);
  assert.throws(() => validateAnswers([{ question_id: closed.id, custom_answer: 'text' }]), /custom text/);
  const uncertain = validateAnswers([{ question_id: closed.id, option_id: 'unsure' }]);
  assert.ok(Object.values(collectSignals(uncertain).tags).every((value) => value === 0));
  const score = ({ option_id, option_ids }) => collectSignals([{ question_id: multiple.id, option_id, option_ids }]);
  const left = score({ option_id: first.id }).tags;
  const right = score({ option_id: second.id }).tags;
  for (const [tag, weight] of Object.entries(score({ option_ids: [first.id, second.id] }).tags)) {
    assert.equal(weight, ((left[tag] || 0) + (right[tag] || 0)) / 2);
  }
});
