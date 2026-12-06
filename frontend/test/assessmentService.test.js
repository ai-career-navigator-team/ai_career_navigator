import assert from 'node:assert/strict'
import test from 'node:test'
import { createAssessmentService, productionAssessmentService, validateAssessmentCapabilities } from '../src/services/assessmentService.js'
import { createQuestionGenerationRequest, questionSourceFromBundle } from '../src/services/assessmentServiceContracts.js'
import { getSkillWorkspace } from '../src/services/skillWorkspace.js'
import { createAssessmentConfiguration } from '../src/components/my-skills/assessment/assessmentConfiguration.js'
import { createPreviewEvaluationProvider } from '../src/components/my-skills/assessment/assessmentEvaluationFixtures.js'
import { previewSkill, previewSource } from '../src/components/my-skills/assessment/assessmentPreviewFixtures.js'
import { createAssessmentServicePreview } from '../src/components/my-skills/assessment/assessmentServiceFixtures.js'
import { checkpointAssessmentSession, createAssessmentSessionInitializer } from '../src/components/my-skills/assessment/assessmentSession.js'
import { createAssessmentSubmission } from '../src/components/my-skills/assessment/assessmentSubmission.js'

const identity = { id: 'profile', workspaceId: 'workspace' }
const scope = getSkillWorkspace(identity)
const day = '2026-01-01T00:00:00.000Z'
const configuration = createAssessmentConfiguration(previewSkill.id, { type: 'mixed', difficulty: 'Advanced', questionCount: 5 }, day)
const generation = { skill: previewSkill, configuration, requestId: 'request-1' }
const source = { ...previewSource, id: 'contract-test-source' }
const questions = source.getQuestionRefs(configuration).map(id => source.getQuestion(id))
const bundle = {
  schemaVersion: 1, scope, skillId: previewSkill.id, assessmentId: 'assessment-remote',
  sourceId: source.id, sourceVersion: 1, delivery: 'fixed', questions,
}

function service(capabilities, request, options) {
  return createAssessmentService({
    scope, isOnline: () => true,
    adapter: { mode: 'production', schemaVersion: 1, capabilities, request },
    ...options,
  })
}

function record({ submitted = false, partition = identity } = {}) {
  const ownerScope = getSkillWorkspace(partition)
  const { session: initial } = createAssessmentSessionInitializer().initialize({
    profile: partition, scope: ownerScope, skillId: previewSkill.id, skills: [previewSkill], configuration, confirmed: true, source,
  })
  const session = checkpointAssessmentSession({ ...initial, id: bundle.assessmentId, startedAt: day, updatedAt: day }, Date.parse(day) + 1000, 'paused')
  const snapshot = createAssessmentSubmission(session)
  const draft = { schemaVersion: 1, scope: ownerScope, id: session.id, skillId: session.skillId, session, revision: 2, savedAt: session.updatedAt }
  const submission = { status: submitted ? 'submitted' : 'submitting', snapshot, evaluationStatus: submitted ? 'awaiting-evaluation' : null }
  return { draft, attempt: { ...draft, submission }, snapshot }
}

async function evaluated(snapshot) {
  const provider = createPreviewEvaluationProvider('completed')
  const { result } = await provider.evaluate(snapshot)
  const providerId = 'test-evaluator'
  return { schemaVersion: 1, status: 'completed', providerId, providerVersion: 1, updatedAt: result.evaluatedAt, result: { ...result, providerId } }
}

test('production fails closed and capabilities reject malformed, dependent or development declarations', async () => {
  let calls = 0
  const request = () => { calls++ }
  assert.equal(productionAssessmentService.availability.available, false)
  for (const value of Object.values(productionAssessmentService.availability.capabilities)) assert.equal(value, false)
  for (const value of [{ adaptive: true }, { retake: true }, { questionUniqueness: true }, { answerReview: true },
    { questionGeneration: 'true' }, { fake: true }]) {
    assert.equal(validateAssessmentCapabilities({ schemaVersion: 1, capabilities: value }), null)
    await assert.rejects(service(value, request).createAssessment(generation), { code: 'unavailable' })
  }
  const development = createAssessmentService({ scope, adapter: { mode: 'development', schemaVersion: 1, capabilities: { questionGeneration: true }, request } })
  await assert.rejects(development.createAssessment(generation), { code: 'unavailable' })
  await assert.rejects(productionAssessmentService.getHistory(), { code: 'unavailable' })
  assert.equal(calls, 0)
})

test('validates generation inputs and adapts only public fixed questions to the existing provider', async () => {
  assert.equal(createQuestionGenerationRequest(previewSkill, { ...configuration, questionCount: 3 }), null)
  const serviceClient = service({ questionGeneration: true }, (operation, request, options) => {
    assert.equal(operation, 'createAssessment')
    assert.equal(options.idempotencyKey, 'request-1')
    assert.deepEqual(request.context, { kind: 'new' })
    assert.equal(request.skill.category, 'management')
    assert.equal(request.supportedQuestionFormats.length, 5)
    const [first, ...rest] = questions
    return {
      ...bundle, systemPrompt: 'private',
      questions: [{ ...first, answerKey: 'a', options: first.options.map(option => ({ ...option, correct: true })) }, ...rest],
    }
  })
  await assert.rejects(serviceClient.createAssessment({ ...generation, requestId: '' }), { code: 'invalid-request' })
  const result = await serviceClient.createAssessment(generation)
  assert.equal(result.systemPrompt, undefined)
  const fixed = questionSourceFromBundle(result)
  assert.deepEqual(fixed.getQuestionRefs(), questions.map(question => question.id))
  assert.equal(fixed.getQuestion(questions[0].id).answerKey, undefined)
  assert.equal(fixed.getQuestion(questions[0].id).options[0].correct, undefined)
  for (const invalid of [
    { ...bundle, sourceId: previewSource.id }, { ...bundle, sourceVersion: 0 }, { ...bundle, skillId: 'another-skill' },
    { ...bundle, scope: 'another-scope' }, { ...bundle, questions: [...questions.slice(1), questions[1]] },
    { ...bundle, questions: [{ ...questions[0], options: [] }, ...questions.slice(1)] },
  ]) {
    await assert.rejects(service({ questionGeneration: true }, () => invalid).createAssessment(generation), { code: 'invalid-response' })
  }
  await assert.rejects(service({ questionGeneration: true }, () => bundle).getQuestions({ ...generation, assessmentId: 'wrong' }), { code: 'invalid-response' })
})

test('adaptive steps require explicit capability and validated provider progression', async () => {
  const adaptive = createAssessmentConfiguration(previewSkill.id, { ...configuration, difficulty: 'Adaptive' }, day)
  const initial = { ...bundle, delivery: 'adaptive', cursor: 'cursor-1', difficulty: 'Beginner', questions: [questions[0]] }
  const step = {
    schemaVersion: 1, scope, assessmentId: bundle.assessmentId, sourceId: bundle.sourceId, sourceVersion: 1,
    previousCursor: 'cursor-1', position: 2, complete: false, cursor: 'cursor-2', difficulty: 'Expert', question: questions[1],
  }
  const client = service({ questionGeneration: true, adaptive: true }, (operation, input) => {
    if (operation === 'createAssessment') return initial
    assert.equal(input.questionId, questions[0].id)
    assert.equal(input.question, undefined)
    return step
  })
  const input = { ...generation, configuration: adaptive }
  const first = await client.createAssessment(input)
  assert.equal(first.position, 1)
  assert.equal(questionSourceFromBundle(first), null)
  const answer = { ...first, configuration: adaptive, question: questions[0], answer: questions[0].options[0].id, skipped: false }
  assert.equal((await client.advanceAdaptive(answer)).difficulty, 'Expert')
  await assert.rejects(client.advanceAdaptive({ ...answer, answer: 'bad-option' }), { code: 'invalid-request' })
  await assert.rejects(service({ questionGeneration: true }, () => initial).createAssessment(input), { code: 'invalid-request' })
  await assert.rejects(service({ questionGeneration: true, adaptive: true }, () => ({ ...step, previousCursor: 'obsolete' }))
    .advanceAdaptive(answer), { code: 'invalid-response' })
})

test('validates scoped reads, revisions, history and explicit retake identity', async () => {
  const { draft, attempt: submitted, snapshot } = record({ submitted: true })
  const completed = { ...submitted, evaluation: await evaluated(snapshot) }
  const capabilities = { questionGeneration: true, retake: true, remotePersistence: true, history: true }
  const client = service(capabilities, (operation, input) => {
    if (operation === 'getSession') return { ...draft, serverSecrets: 'private' }
    if (operation === 'synchronizeProgress') {
      assert.equal(input.expectedRevision, 4)
      assert.equal(input.progress.currentQuestionId, questions[0].id)
      return { ...draft, revision: 5 }
    }
    if (operation === 'getHistory') return { schemaVersion: 1, scope, records: [completed], nextCursor: null }
    assert.equal(input.context.previousAssessmentId, draft.id)
    return { ...bundle, assessmentId: 'retake-attempt' }
  })
  assert.equal((await client.getSession(draft.id, draft.skillId)).serverSecrets, undefined)
  assert.equal((await client.synchronizeProgress(draft, 4)).revision, 5)
  assert.equal((await client.getHistory()).records.length, 1)
  assert.equal((await client.retakeAssessment({ ...generation, previous: completed })).assessmentId, 'retake-attempt')
  await assert.rejects(client.retakeAssessment({ ...generation, previous: submitted }), { code: 'invalid-request' })
  await assert.rejects(service(capabilities, () => bundle).retakeAssessment({ ...generation, previous: completed }), { code: 'invalid-response' })
  await assert.rejects(service(capabilities, () => draft).synchronizeProgress(draft, draft.revision), { code: 'conflict' })
  for (const partition of [{ ...identity, id: 'other' }, { ...identity, workspaceId: 'other' }]) {
    const { draft: foreign, attempt } = record({ partition })
    await assert.rejects(service(capabilities, () => foreign).getSession(draft.id, draft.skillId), { code: 'invalid-response' })
    await assert.rejects(service({ submission: true }, () => assert.fail('foreign request dispatched')).submitAssessment(attempt), { code: 'invalid-request' })
  }
})

test('interrupted submissions keep the same key and snapshot, and overlapping sends coalesce', async () => {
  const { attempt, snapshot } = record()
  const sent = []
  const receipt = { schemaVersion: 1, scope, sessionId: attempt.id, submissionId: snapshot.id, status: 'accepted' }
  const client = service({ submission: true }, async (operation, input, options) => {
    assert.equal(operation, 'submitAssessment')
    sent.push([options.idempotencyKey, input.snapshot])
    if (sent.length === 1) throw new TypeError('interrupted')
    return receipt
  })
  await assert.rejects(client.submitAssessment(attempt), { code: 'network', uncertain: true })
  assert.equal(sent.length, 1)
  assert.deepEqual(await Promise.all([client.submitAssessment(attempt), client.submitAssessment(attempt)]), [receipt, receipt])
  assert.equal(sent.length, 2)
  assert.deepEqual(sent, [[snapshot.id, snapshot], [snapshot.id, snapshot]])
  await assert.rejects(service({ submission: true }, () => ({ ...receipt, submissionId: 'wrong' }))
    .submitAssessment(attempt), { code: 'invalid-response', uncertain: true })
  const rejected = { ...receipt, status: 'rejected' }
  assert.deepEqual(await service({ submission: true }, () => rejected).getSubmissionStatus(attempt), rejected)
})

test('evaluation retrieval preserves provider levels and rejects invalid results and identities', async () => {
  const { attempt, snapshot } = record({ submitted: true })
  const evaluation = await evaluated(snapshot)
  const status = {
    schemaVersion: 1, scope, sessionId: snapshot.sessionId, submissionId: snapshot.id,
    status: 'awaiting-evaluation', updatedAt: snapshot.submittedAt,
  }
  const client = service({ evaluation: true }, operation => operation === 'getEvaluationStatus' ? status : evaluation)
  assert.deepEqual(await client.getEvaluationStatus(attempt), status)
  assert.equal((await client.getEvaluationResult(attempt)).assessedProficiency, 'Intermediate')
  for (const result of [{ ...evaluation.result, overallScore: 101 }, { ...evaluation.result, sessionId: 'wrong' },
    { ...evaluation.result, assessedProficiency: 'Invented' }]) {
    await assert.rejects(service({ evaluation: true }, () => ({ ...evaluation, result })).getEvaluationResult(attempt), { code: 'invalid-response' })
  }
  const failed = { ...status, status: 'failed' }
  assert.equal((await service({ evaluation: true }, () => failed).getEvaluationStatus(attempt)).status, 'failed')
})

test('maps transport failures, cancels stale requests and bounds unsettled transport', async () => {
  for (const [status, code] of [[0, 'network'], [401, 'unauthenticated'], [403, 'forbidden'], [404, 'missing'], [412, 'conflict'],
    [422, 'invalid-request'], [429, 'rate-limited'], [503, 'unavailable']]) {
    await assert.rejects(service({ questionGeneration: true }, () => { throw { status, message: 'private' } })
      .createAssessment(generation), error => error.code === code && error.message !== 'private')
  }
  await assert.rejects(service({ questionGeneration: true }, () => assert.fail('offline request dispatched'), { isOnline: () => false })
    .createAssessment(generation), { code: 'offline' })

  const scopeLifetime = new AbortController()
  let transportSignal
  let settle
  const client = service({ questionGeneration: true }, (_, __, options) => {
    transportSignal = options.signal
    return new Promise(resolve => { settle = resolve })
  }, { signal: scopeLifetime.signal })
  const obsolete = client.createAssessment(generation)
  await Promise.resolve()
  scopeLifetime.abort()
  await assert.rejects(obsolete, { code: 'cancelled' })
  assert.ok(transportSignal.aborted)
  settle(bundle)
  await assert.rejects(client.createAssessment(generation), { code: 'cancelled' })
  await assert.rejects(service({ questionGeneration: true }, () => new Promise(() => {}), { timeoutMs: 5 })
    .createAssessment(generation), { code: 'timeout' })
})

test('development service exercises deterministic failures and genuine capabilities remain unavailable', async () => {
  for (const [scenario, code] of Object.entries({
    unavailable: 'unavailable', invalid: 'invalid-response', network: 'network', authentication: 'unauthenticated',
    conflict: 'conflict', interruption: 'network',
  })) {
    const { service: client, run } = createAssessmentServicePreview(scope, scenario)
    assert.equal(client.availability.mode, 'development')
    await assert.rejects(run(), { code, uncertain: scenario === 'interruption' })
    client.dispose()
  }
  assert.equal((await createAssessmentServicePreview(scope, 'pending').run()).status, 'awaiting-evaluation')
  assert.equal((await createAssessmentServicePreview(scope, 'completed').run()).overallScore, 78)
  assert.equal(productionAssessmentService.availability.available, false)
})
