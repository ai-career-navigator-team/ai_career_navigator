import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ASSESSMENT_QUESTION_VERSION, getAssessmentAnswerError, measureAssessmentResponse, validateAssessmentQuestion,
} from '../src/components/my-skills/assessment/assessmentQuestionModel.js'
import {
  malformedPreviewSource, previewConfiguration, previewProfile, previewScope, previewSkill, previewSkills, previewSource,
} from '../src/components/my-skills/assessment/assessmentPreviewFixtures.js'
import {
  createAssessmentSessionInitializer, isAssessmentSession, updateAssessmentAnswer,
} from '../src/components/my-skills/assessment/assessmentSession.js'

const [single, multiple, written, practical, scenario] = previewSource.getQuestionRefs().map(previewSource.getQuestion)

const previewInput = {
  profile: previewProfile, scope: previewScope, skillId: previewSkill.id, skills: previewSkills,
  configuration: previewConfiguration, confirmed: true, source: previewSource,
}

test('validates every fixture against the documented compatibility matrix', () => {
  for (const [type, supported] of Object.entries({
    knowledge: [single, multiple, written],
    practical: [written, practical],
    scenario: [scenario],
    mixed: [single, multiple, written, practical, scenario],
  })) {
    for (const question of [single, multiple, written, practical, scenario]) {
      assert.equal(Boolean(validateAssessmentQuestion(question, question.id, type)), supported.includes(question))
    }
  }
})

test('rejects malformed definitions and excludes source-only fields from a frozen question snapshot', () => {
  for (const question of [
    { ...single, version: ASSESSMENT_QUESTION_VERSION + 1 },
    { ...single, kind: 'unsupported' },
    { ...single, prompt: '  ' },
    { ...single, instructions: {} },
    { ...single, options: Array(2) },
    { ...single, options: [single.options[0], single.options[0]] },
    { ...single, options: [{ id: '', label: 'A' }, { id: 'b', label: 'B' }] },
    { ...written, constraints: { maxCharacters: 0 } },
    { ...written, constraints: { maxWords: 1.5 } },
    { ...written, constraints: { minWords: 1 } },
    { ...practical, exercise: { requirements: ['Task'], deliverables: [] } },
    { ...scenario, scenario: { description: 'Overview' } },
  ]) assert.equal(validateAssessmentQuestion(question, question.id, 'mixed'), null)
  assert.equal(validateAssessmentQuestion(single, 'wrong-reference', 'mixed'), null)

  const normalized = validateAssessmentQuestion({
    ...single, answerKey: 'secret', rubric: 'secret',
    options: single.options.map(option => ({ ...option, correct: true })),
  }, single.id, 'mixed')
  assert.deepEqual(normalized, single)
  assert.ok(Object.isFrozen(normalized.options[0]))

  const technical = validateAssessmentQuestion({
    ...practical,
    prompt: 'Write a short function that lists milestones.',
    exercise: { requirements: ['Return milestones in order.'], deliverables: ['Submit source code.'], preserveFormatting: true },
  }, practical.id, 'practical')
  assert.deepEqual(technical.exercise.examples, [])
  assert.equal(technical.exercise.preserveFormatting, true)
})

test('invalid fixtures are rejected before session initialization and the valid preview can still start', () => {
  const { initialize } = createAssessmentSessionInitializer()
  assert.deepEqual(initialize({ ...previewInput, source: malformedPreviewSource }), { status: 'invalid-question' })
  assert.equal(initialize(previewInput).status, 'active')
})

test('counts multiline and Unicode text and validates configured response limits', () => {
  assert.deepEqual(measureAssessmentResponse('  first\nsecond 😀  '), { words: 3, characters: 18 })
  assert.deepEqual(measureAssessmentResponse('\n\t '), { words: 0, characters: 3 })
  assert.match(getAssessmentAnswerError(written, 'word '.repeat(61)), /60 words/)
  assert.match(getAssessmentAnswerError(written, '😀'.repeat(401)), /400 characters/)
  assert.equal(getAssessmentAnswerError(written, '😀'.repeat(400)), null)
})

test('records, edits and clears answers using the appropriate record type only', () => {
  let { session } = createAssessmentSessionInitializer().initialize(previewInput)
  function submit(value) {
    const questionId = session.questionRefs[session.currentQuestionIndex]
    const result = updateAssessmentAnswer(session, {
      sessionId: session.id, scope: previewScope, questionId, value,
      updatedAt: new Date(Date.parse(session.updatedAt) + 1).toISOString(),
    })
    if (result.session) session = result.session
    return result
  }

  submit(single.options[0].id)
  submit(single.options[1].id)
  assert.equal(session.answers[0].selectedOptionId, single.options[1].id)
  assert.ok(submit(multiple.options[0].id).error)
  submit(null)
  assert.deepEqual(session.answers, [])

  session = { ...session, currentQuestionIndex: 1 }
  const ids = multiple.options.slice(0, 2).map(option => option.id)
  submit(ids)
  ids.push('out-of-scope')
  assert.equal(session.answers[0].selectedOptionIds.length, 2)
  assert.ok(submit([ids[0], ids[0]]).error)
  assert.ok(submit(['unknown-option']).error)
  submit([ids[1]])
  assert.deepEqual(session.answers[0].selectedOptionIds, [ids[1]])
  submit([])
  assert.deepEqual(session.answers, [])

  const response = '  first line\n\t<tag> 😀'
  for (const index of [2, 3, 4]) {
    session = { ...session, currentQuestionIndex: index }
    submit(response)
    assert.equal(session.answers.at(-1).response, response)
  }
  assert.equal(session.answers.length, 3)
  assert.ok(isAssessmentSession(session))
  session = { ...session, currentQuestionIndex: 2 }
  submit('\n\t ')
  assert.equal(session.answers.some(answer => answer.questionId === written.id), false)
  assert.ok(isAssessmentSession(session))
})

test('rejects stale, paused, cross-session, cross-workspace and mismatched answer updates', () => {
  const { session } = createAssessmentSessionInitializer().initialize(previewInput)
  const other = createAssessmentSessionInitializer().initialize(previewInput).session
  const update = {
    sessionId: session.id, scope: session.scope, questionId: single.id,
    value: single.options[0].id, updatedAt: session.updatedAt,
  }
  for (const change of [
    { sessionId: other.id }, { scope: '["id","another-profile","development-preview"]' },
    { scope: '["id","assessment-session-fixture","other-workspace"]' },
    { questionId: multiple.id }, { updatedAt: '2000-01-01' },
  ]) assert.ok(updateAssessmentAnswer(session, { ...update, ...change }).error)
  assert.ok(updateAssessmentAnswer({ ...session, status: 'paused' }, update).error)
  assert.ok(updateAssessmentAnswer({ ...session, currentQuestionIndex: 1 }, update).error)
  const answered = updateAssessmentAnswer(session, update).session
  for (const mutation of [
    { kind: 'multiple-choice' }, { selectedOptionId: null }, { selectedOptionId: 'unknown' }, { response: 'wrong field' },
  ]) assert.equal(isAssessmentSession({ ...answered, answers: [{ ...answered.answers[0], ...mutation }] }), false)
})
