import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, ws: false },
  plugins: [{
    name: 'assessment-test-adapter',
    load(id) {
      if (!id.endsWith('/assessmentPreviewAdapter.js')) return
      return `
        export const requestAssessment = async () => 'requested-session'
        export const getAssessment = async () => globalThis.assessmentTestResponse
      `
    }
  }]
})
after(() => server.close())
const [data, service, answers, drafts, results] = await Promise.all([
  'assessmentData', 'assessmentService', 'assessmentAnswers', 'assessmentDraft', 'assessmentResultsData'
].map(module => server.ssrLoadModule(`/src/services/assessment/${module}.js`)))

function fixture() {
  const types = ['likert-5', 'single-choice', 'multiple-choice', 'situational', 'open_ended']
  return {
    id: 'requested-session',
    schemaVersion: 'preview-1',
    frameworkVersion: 'preview-1',
    questionSetVersion: 'preview-1',
    createdAt: '2026-01-01T12:00:00.000Z',
    totalQuestionCount: 20,
    questions: data.dimensions.flatMap((dimension, dimensionIndex) => Array.from({ length: 4 }, (_, index) => {
      const type = types[(index + dimensionIndex) % types.length]
      return {
        id: `${dimension}-${index}`, dimension, type, constructId: 'construct',
        statement: 'Isolated assessment test question', required: index !== 0,
        ...(type === 'open_ended' ? {} : {
          options: Array.from({ length: type === 'likert-5' ? 5 : 3 }, (_, i) => ({
            id: `option-${i}`, label: `Choice ${i}`
          }))
        })
      }
    }))
  }
}

test('generation preserves the requested session and original question order', async () => {
  globalThis.assessmentTestResponse = fixture()
  const id = await service.requestAssessment()
  const session = await service.getAssessment(id)
  assert.deepEqual(session, globalThis.assessmentTestResponse)
  assert.equal(new Set(session.questions.map(question => question.id)).size, 20)
  assert.equal(new Set(session.questions.map(question => question.type)).size, 5)
})

const invalidSessions = {
  'mismatched session ID': session => { session.id = 'different-session' },
  'blank session ID': session => { session.id = ' ' },
  'unsupported schema version': session => { session.schemaVersion = 'unsupported' },
  'unsupported framework version': session => { session.frameworkVersion = 'unsupported' },
  'unsupported question-set version': session => { session.questionSetVersion = 'unsupported' },
  'invalid date': session => { session.createdAt = '2026-02-30T12:00:00.000Z' },
  'missing question': session => { session.questions.pop() },
  'additional question': session => { session.questions.push(session.questions[0]) },
  'duplicate question ID': session => { session.questions[1].id = session.questions[0].id },
  'invalid dimension': session => { session.questions[0].dimension = 'invalid' },
  'incorrect dimension distribution': session => { session.questions[0].dimension = session.questions[4].dimension },
  'unsupported question type': session => { session.questions[0].type = 'invalid' },
  'missing statement': session => { delete session.questions[0].statement },
  'malformed required flag': session => { session.questions[0].required = 'yes' },
  'invalid option ID': session => { session.questions[0].options[0].id = '' },
  'duplicate option ID': session => { session.questions[0].options[1].id = session.questions[0].options[0].id },
  'invalid written limit': session => { session.questions.find(question => question.type === 'open_ended').maxResponseLength = 0 },
  'options on written question': session => { session.questions.find(question => question.type === 'open_ended').options = ['option'] }
}

for (const [name, invalidate] of Object.entries(invalidSessions)) {
  test(`generation rejects ${name}`, async () => {
    globalThis.assessmentTestResponse = fixture()
    invalidate(globalThis.assessmentTestResponse)
    await assert.rejects(service.getAssessment('requested-session'))
  })
}

const written = 'Écrire 中文 😀\n<img src=x onerror="window.assessmentTestExecuted=true">'
const validAnswer = question => question.type === 'open_ended' ? written : [question.options[0].id]

for (let count = 0; count <= 20; count++) {
  test(`progress counts ${count} answered questions as ${count * 5}%`, () => {
    const session = fixture()
    const map = new Map(session.questions.slice(0, count).map(question => [question.id, validAnswer(question)]))
    assert.deepEqual(answers.getAssessmentProgress(session, map), {
      totalQuestions: 20, answeredQuestions: count, unansweredQuestions: 20 - count, percentage: count * 5
    })
  })
}

test('answer updates replace selections and clear answers without altering previous state', () => {
  const session = fixture()
  const [radio, , multi] = session.questions
  const empty = new Map()
  let map = answers.updateAssessmentAnswer(session, empty, radio.id, [radio.options[0].id])
  const previous = map
  map = answers.updateAssessmentAnswer(session, map, radio.id, [radio.options[1].id])
  map = answers.updateAssessmentAnswer(session, map, multi.id, multi.options.map(option => option.id))
  assert.equal(answers.getAssessmentProgress(session, map).answeredQuestions, 2)
  assert.equal(empty.size, 0)
  assert.deepEqual(previous.get(radio.id), [radio.options[0].id])
  assert.deepEqual(map.get(radio.id), [radio.options[1].id])
  assert.equal(answers.updateAssessmentAnswer(session, map, radio.id, ['unknown']), map)
  assert.equal(answers.updateAssessmentAnswer(session, map, multi.id, ['option-0', 'option-0']), map)
  assert.equal(answers.updateAssessmentAnswer(session, map, multi.id, []).has(multi.id), false)
})

test('validation separates readiness from progress and rejects malformed supplied answers', () => {
  const session = fixture()
  const map = new Map(session.questions.filter(question => question.required).map(question => [question.id, validAnswer(question)]))
  assert.equal(answers.validateAssessmentAnswers(session, map).ready, true)
  assert.equal(answers.getAssessmentProgress(session, map).percentage, 75)
  map.set('unknown', ['option-0'])
  assert.equal(answers.validateAssessmentAnswers(session, map).ready, false)
  assert.equal(answers.getAssessmentProgress(session, map).percentage, 75)
  const question = session.questions.find(question => question.type === 'open_ended')
  for (const value of [null, [], 'x'.repeat(2001)]) assert.equal(answers.isValidAnswer(question, value), false)
  for (const value of ['', '  \n', written, 'x'.repeat(2000)]) assert.equal(answers.isValidAnswer(question, value), true)
  map.set(question.id, '  \n ')
  assert.equal(answers.getAssessmentProgress(session, map).answeredQuestions, 14)
  question.maxResponseLength = 5
  assert.equal(answers.isValidAnswer(question, '12345'), true)
  assert.equal(answers.isValidAnswer(question, '123456'), false)
  assert.equal(answers.isValidAnswer(session.questions[0], ['option-0', 'option-1']), false)
})

test('draft restoration preserves Unicode, line breaks, position, and question order', () => {
  const session = fixture()
  const questionIndex = session.questions.findIndex(question => question.type === 'open_ended')
  const questionId = session.questions[questionIndex].id
  const draft = {
    draftVersion: 1, workspaceId: 'test-workspace', status: 'in_progress', session,
    currentQuestionId: questionId, questionIndex, updatedAt: '2026-01-02T00:00:00.000Z',
    answers: [[questionId, written]]
  }
  const restored = drafts.restoreAssessmentDraft(draft, draft.workspaceId)
  assert.deepEqual(restored.session, session)
  assert.equal(restored.answers.get(questionId), written)
  assert.equal(restored.questionIndex, questionIndex)
  assert.throws(() => drafts.restoreAssessmentDraft(draft, 'other-workspace'))
  assert.throws(() => drafts.restoreAssessmentDraft({ ...draft, draftVersion: 2 }, draft.workspaceId))
  assert.throws(() => drafts.restoreAssessmentDraft({
    ...draft, updatedAt: '2026-02-30T12:00:00.000Z'
  }, draft.workspaceId))
  assert.throws(() => drafts.restoreAssessmentDraft({ ...draft, answers: [...draft.answers, ...draft.answers] }, draft.workspaceId))
  assert.throws(() => drafts.restoreAssessmentDraft({
    ...draft, session: { ...session, questionSetVersion: 'unsupported' }
  }, draft.workspaceId))
})

test('ready Results allow omitted optional sections and reject malformed metadata and sections', () => {
  const session = fixture()
  const result = {
    sessionId: session.id, schemaVersion: '1', frameworkVersion: session.frameworkVersion,
    questionSetVersion: session.questionSetVersion, status: 'ready', resultId: 'isolated-result',
    methodologyVersion: 'test-methodology', createdAt: session.createdAt, completedAt: session.createdAt
  }
  assert.deepEqual(results.validateAssessmentResults(result, session), result)
  for (const change of [
    { methodologyVersion: ' ' }, { resultId: '' }, { status: 'unexpected' }, { sessionId: 'other' },
    { schemaVersion: 'unsupported' }, { frameworkVersion: 'unsupported' }, { questionSetVersion: 'unsupported' },
    { createdAt: '2026-02-30T12:00:00Z' }, { sections: { unknown: {} } },
    { sections: { riasecProfile: { scores: { realistic: Infinity } } } }
  ]) assert.throws(() => results.validateAssessmentResults({ ...result, ...change }, session))
})
