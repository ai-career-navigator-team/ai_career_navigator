import test from 'node:test'
import assert from 'node:assert/strict'

import {
  getOptimizationSuggestions,
  filterSuggestions,
  getSuggestionCounts,
} from './optimizationSuggestionsModel.js'

const context = {
  workspaceId: 'test-workspace',
  sourceId: 'test-cv',
  operationId: 'test-operation',
  sectionIds: ['summary'],
}

function fixture() {
  return {
    schemaVersion: 1,
    workspaceId: context.workspaceId,
    sourceId: context.sourceId,
    operationId: context.operationId,
    provenance: 'live',
    status: 'completed',
    overall: { original: 65, projected: 85 },
    categories: [],
    sections: [{
      id: 'summary',
      original: 65,
      projected: 85,
      status: 'needs_improvement',
    }],
    findings: [{
      id: 'suggestion-1',
      type: 'improvement',
      sectionId: 'summary',
      title: 'Improve clarity',
      description: 'Improve the existing wording.',
      evidence: 'Synthetic evidence.',
      priority: 'high',
      suggestion: {
        categoryId: 'clarity',
        original: 'Original sample',
        suggested: 'Improved sample',
        explanation: 'Clearer wording.',
        expectedBenefit: 'Readability',
      },
    }],
  }
}

test('returns validated suggestions', () => {
  const records = getOptimizationSuggestions(fixture(), context)
  assert.equal(records.length, 1)
  assert.equal(records[0].status, 'proposed')
  assert.equal(records[0].suggested, 'Improved sample')
})

test('rejects mismatched workspace, source and operation', () => {
  for (const field of ['workspaceId', 'sourceId', 'operationId']) {
    assert.equal(
      getOptimizationSuggestions(fixture(), {
        ...context,
        [field]: 'wrong',
      }),
      null
    )
  }
})

test('rejects unauthorized demo results', () => {
  const result = fixture()
  result.provenance = 'demo'
  assert.equal(getOptimizationSuggestions(result, context), null)
})

test('does not invent replacement content', () => {
  const result = fixture()
  delete result.findings[0].suggestion
  const [record] = getOptimizationSuggestions(result, context)
  assert.equal(record.status, 'guidance')
  assert.equal(record.suggested, null)
})

test('malformed suggestion details become guidance only', () => {
  const result = fixture()
  result.findings[0].suggestion.categoryId = 'invalid'
  const [record] = getOptimizationSuggestions(result, context)
  assert.equal(record.status, 'guidance')
  assert.equal(record.original, null)
})

test('identical replacement text becomes guidance only', () => {
  const result = fixture()
  const detail = result.findings[0].suggestion
  detail.suggested = detail.original
  assert.equal(
    getOptimizationSuggestions(result, context)[0].status,
    'guidance'
  )
})

test('search is case insensitive', () => {
  const records = getOptimizationSuggestions(fixture(), context)
  assert.equal(filterSuggestions(records, { query: 'CLARITY' }).length, 1)
  assert.equal(filterSuggestions(records, { query: 'missing' }).length, 0)
})

test('filters by priority, category and section', () => {
  const records = getOptimizationSuggestions(fixture(), context)
  assert.equal(filterSuggestions(records, {
    priority: 'high',
    category: 'clarity',
    section: 'summary',
  }).length, 1)
  assert.equal(filterSuggestions(records, { priority: 'low' }).length, 0)
  assert.equal(filterSuggestions(records, { category: 'ats' }).length, 0)
  assert.equal(filterSuggestions(records, { section: 'education' }).length, 0)
})

test('sorts without mutating input', () => {
  const records = [
    { priority: 'low', title: 'Z' },
    { priority: 'high', title: 'A' },
  ]
  assert.equal(filterSuggestions(records)[0].priority, 'high')
  assert.equal(filterSuggestions(records, { sort: 'title' })[0].title, 'A')
  assert.equal(records[0].priority, 'low')
})

test('calculates counts from available records', () => {
  const records = getOptimizationSuggestions(fixture(), context)
  assert.deepEqual(getSuggestionCounts(records), {
    total: 1,
    high: 1,
    medium: 0,
    low: 0,
  })
})

test('preserves the original result', () => {
  const result = fixture()
  const before = JSON.stringify(result)
  getOptimizationSuggestions(result, context)
  assert.equal(JSON.stringify(result), before)
})
