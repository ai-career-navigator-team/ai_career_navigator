import assert from 'node:assert/strict'
import test from 'node:test'
import { validateAnalysisResult } from '../analysisResultValidation.js'
import { createMockResult } from '../development/mockAnalysisResults.js'
import { fixtureId, summary, experience } from '../development/mockRecommendations.js'
import { recommendationView } from '../recommendations/recommendationValidation.js'
import { applyReviewedSuggestion, canApplySuggestion } from '../recommendations/suggestionWorkingCopy.js'

const attemptId = 'attempt-0312'
const workspaceId = 'workspace-0312'
const resultFor = (variant, sections) => createMockResult(attemptId, 'completed', undefined, sections, variant)
const validate = result => validateAnalysisResult(result, attemptId, 'completed')

test('valid recommendation fixtures retain the result and reject contradictory values and references', () => {
  for (const variant of [undefined, 'application', 'empty', 'partial', 'unavailable']) {
    const result = resultFor(variant)
    assert.equal(validate(result), result)
  }
  for (const variant of ['malformed', 'duplicate', 'invalid-reference', 'invalid-priority']) {
    assert.equal(validate(resultFor(variant)), null)
  }
  for (const patch of [
    { attemptId: 'other' }, { sectionIds: ['missing'] }, { categoryId: 'missing' }, { priority: ['high'] },
    { type: 'guidance' }, { evidence: [{ page: -1 }] }, { applicability: 'manual' }, { target: null }
  ]) {
    const result = resultFor('application')
    Object.assign(result.recommendations.records[0], patch)
    assert.equal(validate(result), null)
  }
  const invalid = resultFor('application')
  invalid.recommendations.records[0].target.field = '__proto__'
  assert.equal(validate(invalid), null)
  const invalidFieldType = resultFor('application')
  invalidFieldType.recommendations.records[1].target.field = ['experience_description']
  assert.equal(validate(invalidFieldType), null)
  const custom = resultFor('custom', 'custom')
  assert.equal(validate(custom), custom)
  assert.match(custom.recommendations.records[3].suggested, /ملاحظات البحث\n研究/)
})

test('priority, saved and section filters preserve stable order and summary counts', () => {
  const collection = resultFor().recommendations
  const saved = new Set([collection.records[0].id, collection.records[1].id])
  for (const [filter, section, expected] of [
    ['all', '', [0, 1, 2, 3]], ['high', '', [0]], ['medium', '', [1]], ['low', 'projects', [2]],
    ['high', 'experience', []], ['saved', 'experience', [1]], ['saved', 'summary', [0]]
  ]) {
    const view = recommendationView(collection, saved, filter, section)
    assert.deepEqual(view.visible, expected.map(index => collection.records[index]))
    assert.deepEqual([view.total, view.high, view.saved], [4, 1, 2])
  }
  saved.delete(collection.records[0].id)
  assert.deepEqual(recommendationView(collection, saved, 'saved', 'summary').visible, [])
  assert.equal(recommendationView(resultFor('empty').recommendations, saved, 'all').total, 0)
  assert.equal(recommendationView(resultFor('unavailable').recommendations, saved, 'all').total, null)
  assert.equal(recommendationView(resultFor('partial').recommendations, saved, 'all').total, 2)
})

function application() {
  const source = {
    id: fixtureId, workspaceId, updatedAt: 'synthetic-revision-1',
    data: { basicInformation: { name: 'Synthetic', summary }, workExperience: [{ id: 'demo-role', description: experience }],
      template: 'modern', sections: { order: ['summary', 'experience'] }, design: { columns: 'one' }, international: { locale: 'en' } }
  }
  const snapshot = { localCVId: source.id, revision: source.updatedAt, sections: [{ id: 'summary' }, { id: 'experience' }] }
  const records = resultFor('application').recommendations.records
  const options = {
    attemptId, workspaceId, authorized: id => id === workspaceId, source, snapshot, confirmed: true,
    recommendation: records[0], replacement: records[0].suggested
  }
  return { options, records, source, snapshot }
}

test('multiple reviewed replacements reuse an independent working copy and reject duplicates and conflict', () => {
  const { options, records, source, snapshot } = application()
  const original = structuredClone(source)
  const snapshotBefore = structuredClone(snapshot)
  const initial = applyReviewedSuggestion(options)
  assert.ok(initial)
  assert.notEqual(initial.data.sections, source.data.sections)
  assert.equal(initial.data.basicInformation.summary, options.replacement)
  assert.equal(applyReviewedSuggestion({ ...options, state: initial }), null)
  assert.equal(applyReviewedSuggestion({ ...options, state: initial, recommendation: records[4] }), null)
  const second = applyReviewedSuggestion({ ...options, state: initial, recommendation: records[1], replacement: records[1].suggested })
  assert.deepEqual([...second.applied], records.slice(0, 2).map(record => record.id))
  assert.deepEqual(source, original)
  assert.deepEqual(snapshot, snapshotBefore)
  assert.equal(initial.data.workExperience[0].description, experience)
  assert.deepEqual(second.data, {
    ...original.data, basicInformation: { ...original.data.basicInformation, summary: options.replacement },
    workExperience: [{ id: 'demo-role', description: records[1].suggested }]
  })
})

test('application refuses invalid revisions, hidden or missing entries and cross-workspace targets', () => {
  const { options, records, source, snapshot } = application()
  const replace = patch => ({ ...records[0], target: { ...records[0].target, ...patch } })
  for (const patch of [
    { confirmed: false }, { replacement: '  ' }, { replacement: 'x'.repeat(501) }, { workspaceId: 'other' },
    { authorized: () => false }, { attemptId: 'other' }, { source: { ...source, id: 'real-cv' } },
    { source: { ...source, workspaceId: 'other' } }, { source: { ...source, updatedAt: 'new-revision' } },
    { snapshot: { ...snapshot, sections: [] } }, { snapshot: { ...snapshot, revision: 'other' } },
    { recommendation: records[5] }, { recommendation: replace({ expected: 'different' }) },
    { recommendation: replace({ field: 'template' }) }, { recommendation: replace({ operation: 'delete' }) },
    { recommendation: { ...records[1], target: { ...records[1].target, entryId: 'missing' } } },
    { source: { ...source, data: { ...source.data, sections: { settings: { summary: { hidden: true } } } } } }
  ]) assert.equal(applyReviewedSuggestion({ ...options, ...patch }), null)
  const state = applyReviewedSuggestion(options)
  state.data.workExperience[0].description = 'Changed working copy'
  assert.equal(canApplySuggestion({ ...options, state, recommendation: records[1] }), false)
})
