import assert from 'node:assert/strict'
import test from 'node:test'
import { createAnalysisRepository } from '../actions/analysisRepository.js'
import { cleanReport, readAnalysis } from '../actions/analysisRecords.js'
import { prepareEditableCopy } from '../actions/editableCopy.js'
import { createMemoryOperation } from '../development/actionDemo.js'
import { createMockResult } from '../development/mockAnalysisResults.js'
import { fixtureId, experience, summary } from '../development/mockRecommendations.js'
import { applyReviewedSuggestion } from '../recommendations/suggestionWorkingCopy.js'

const workspaceId = 'workspace-a'
const document = { source: 'saved', id: fixtureId, revision: 'synthetic-revision-1', name: 'Contract CV' }
function payload({ attempt = 'attempt-a', status = 'completed', provenance = 'live', variant } = {}) {
  return {
    ...createMockResult(attempt, status, undefined, undefined, variant), provenance,
    context: { document, settings: { careerLevel: 'student' }, selection: { file: new Blob(['private raw content']) },
      snapshot: { hidden: 'private hidden content' }, workingCopy: { data: 'private working copy' } }
  }
}

test('report serialization validates and minimizes input while preserving partial and authoritative values', () => {
  const input = payload()
  input.context.document = { ...document, hidden: 'private' }
  input.findings.records[0].unexpected = { hidden: 'private' }
  const report = cleanReport(input, 'live')
  assert.deepEqual(report.context.document, document)
  assert.deepEqual(Object.keys(report.context).sort(), ['document', 'settings'])
  assert.doesNotMatch(JSON.stringify(report), /private|unexpected|workingCopy|snapshot/)
  assert.equal(report.overall.score, input.overall.score)
  assert.equal(report.findings.records.length, 15)
  assert.equal(cleanReport(payload({ status: 'partial' }), 'live').overall.availability, 'unable')
  assert.equal(cleanReport(payload({ provenance: 'demo' }), 'live'), null)
  assert.equal(cleanReport(payload({ variant: 'invalid-priority' }), 'live'), null)
  assert.equal(readAnalysis({ version: 2, workspaceId }, workspaceId, 'live'), null)
})

test('workspace-scoped saves converge on one attempt and deleting a report preserves its independent suggestions', async () => {
  const repository = createAnalysisRepository(createMemoryOperation(), id => id.startsWith('workspace-'))
  const input = payload()
  const [first, second] = await Promise.all([repository.saveAnalysis(workspaceId, input), repository.saveAnalysis(workspaceId, input)])
  assert.equal(first.id, second.id)
  assert.equal((await repository.listAnalyses('workspace-b')).records.length, 0)
  await repository.removeAnalysis('workspace-b', first.id)
  const recommendation = input.recommendations.records[0]
  const saved = await repository.saveSuggestion(workspaceId, input, recommendation.id, 'Reviewed text')
  const savedAgain = await repository.saveSuggestion(workspaceId, input, recommendation.id, 'Different edit')
  assert.equal(savedAgain.id, saved.id)
  const list = await repository.listSuggestions(workspaceId)
  assert.equal(list.records[0].recommendation.suggested, recommendation.suggested)
  assert.equal(list.records[0].recommendation.edited, 'Reviewed text')
  assert.equal(list.records[0].recommendation.target, undefined)
  await repository.removeAnalysis(workspaceId, first.id)
  assert.equal((await repository.listAnalyses(workspaceId)).records.length, 0)
  assert.equal((await repository.listSuggestions(workspaceId)).records.length, 1)
  await repository.removeSuggestion(workspaceId, saved.id)
  assert.equal((await repository.listSuggestions(workspaceId)).records.length, 0)
})

test('invalid writes, simulated provenance, transaction failure and revocation fail closed', async () => {
  const storage = createMemoryOperation()
  let active = true
  let fail = true
  const repository = createAnalysisRepository(async (...args) => {
    if (fail && args[2] === 'readwrite') { fail = false; throw new Error('failure') }
    return storage(...args)
  }, id => active && id === workspaceId)
  await assert.rejects(repository.saveAnalysis(workspaceId, payload({ provenance: 'demo' })))
  await assert.rejects(repository.saveAnalysis(workspaceId, payload()))
  assert.equal((await repository.listAnalyses(workspaceId)).records.length, 0)
  await repository.saveAnalysis(workspaceId, payload())
  assert.equal((await repository.listAnalyses(workspaceId)).records.length, 1)
  active = false
  await assert.rejects(repository.listAnalyses(workspaceId))
  await assert.rejects(repository.saveAnalysis(workspaceId, payload()))
})

test('copy handoff replays reviewed changes, preserves hidden content and assigns independent identity', () => {
  const result = payload({ variant: 'application' })
  const source = { id: fixtureId, workspaceId, updatedAt: document.revision, status: 'completed',
    data: { template: 'modern', design: { columns: 'one' }, international: { locale: 'en' },
      basicInformation: { summary }, workExperience: [{ id: 'demo-role', description: experience }],
      sections: { order: ['summary', 'experience', 'private'], settings: { private: { hidden: true } }, custom: [{ id: 'private', entries: [] }] } }
  }
  const snapshot = { localCVId: source.id, revision: source.updatedAt, sections: [{ id: 'summary' }, { id: 'experience' }] }
  const options = { result, source, snapshot, title: 'Independent copy', workspaceId, authorized: id => id === workspaceId }
  const original = structuredClone(source)
  const targets = result.recommendations.records.slice(0, 2)
  const workingCopy = targets.reduce((state, recommendation) => applyReviewedSuggestion({
    state, recommendation, replacement: recommendation.suggested, confirmed: true,
    attemptId: result.operationId, workspaceId, authorized: options.authorized, source, snapshot
  }), null)
  const copy = prepareEditableCopy({ ...options, workingCopy })
  assert.equal(copy.title, 'Independent copy')
  assert.notEqual(copy.id, source.id)
  assert.deepEqual(copy.data, workingCopy.data)
  assert.notEqual(copy.data.sections, source.data.sections)
  assert.deepEqual(source, original)
  assert.deepEqual(prepareEditableCopy(options).data, source.data)
  assert.equal(prepareEditableCopy({ ...options, source: { ...source, updatedAt: 'stale' } }), null)
  assert.equal(prepareEditableCopy({ ...options, authorized: () => false }), null)
  assert.equal(prepareEditableCopy({ ...options, result: { ...result, provenance: 'demo' } }), null)
  assert.equal(prepareEditableCopy({ ...options, workingCopy: { ...workingCopy, data: { ...workingCopy.data, template: 'other' } } }), null)
  assert.equal(prepareEditableCopy({ ...options, workingCopy: { ...workingCopy, reviewed: [...workingCopy.reviewed, workingCopy.reviewed[0]] } }), null)
})
