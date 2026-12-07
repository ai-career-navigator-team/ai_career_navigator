import test from 'node:test'
import assert from 'node:assert/strict'

import {
  getComparisonModel,
  getVisibleChanges,
  getTextDifference,
} from './optimizationComparisonModel.js'

const context = {
  workspaceId: 'comparison-workspace',
  sourceId: 'comparison-source',
  operationId: 'comparison-operation',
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
      id: 'change-1',
      type: 'improvement',
      sectionId: 'summary',
      priority: 'high',
      title: 'Improve clarity',
      description: 'Clarify existing content.',
      evidence: 'Sample evidence.',
      suggestion: {
        categoryId: 'clarity',
        original: 'Original wording.',
        suggested: 'Clearer wording.',
        explanation: 'More concise language.',
        expectedBenefit: 'Improved clarity.',
      },
    }],
  }
}

test('compares validated proposed content and scores', () => {
  const model = getComparisonModel(fixture(), context)
  assert.equal(model.originalScore, 65)
  assert.equal(model.projectedScore, 85)
  assert.equal(model.improvement, 20)
  assert.equal(model.changes.length, 1)
})

test('rejects incorrect workspace, source and operation', () => {
  for (const field of ['workspaceId', 'sourceId', 'operationId']) {
    assert.equal(getComparisonModel(fixture(), {
      ...context,
      [field]: 'wrong',
    }), null)
  }
})

test('rejects unauthorized demo results', () => {
  const result = fixture()
  result.provenance = 'demo'
  assert.equal(getComparisonModel(result, context), null)
})

test('guidance is not treated as replacement content', () => {
  const result = fixture()
  delete result.findings[0].suggestion
  const model = getComparisonModel(result, context)
  assert.equal(model.changes.length, 0)
  assert.equal(model.guidanceCount, 1)
})

test('preserves unavailable scores', () => {
  const result = fixture()
  result.overall.projected = null
  const model = getComparisonModel(result, context)
  assert.equal(model.projectedScore, null)
  assert.equal(model.improvement, null)
})

test('preserves genuine zero and negative differences', () => {
  const result = fixture()
  result.overall = { original: 20, projected: 0 }
  const model = getComparisonModel(result, context)
  assert.equal(model.projectedScore, 0)
  assert.equal(model.improvement, -20)
})

test('filters by section, category and priority', () => {
  const model = getComparisonModel(fixture(), context)

  assert.equal(getVisibleChanges(model, {
    section: 'summary',
    category: 'clarity',
    priority: 'high',
  }).length, 1)

  assert.equal(getVisibleChanges(model, {
    priority: 'low',
  }).length, 0)
})

test('text difference reconstructs both versions exactly', () => {
  const examples = [
    ['Original wording.', 'Clearer wording.'],
    ['abc', 'abc'],
    ['', 'new text'],
    ['old text', ''],
    ['A😀B', 'A🚀B'],
    ['你好世界', '你好朋友'],
    ['first\nsecond', 'first\nthird'],
    ['abc', 'xyz'],
  ]

  for (const [before, after] of examples) {
    const diff = getTextDifference(before, after)
    assert.equal(diff.leading + diff.removed + diff.trailing, before)
    assert.equal(diff.leading + diff.added + diff.trailing, after)
  }
})

test('rejects malformed or oversized comparison text', () => {
  assert.equal(getTextDifference(null, 'text'), null)
  assert.equal(getTextDifference('a'.repeat(10001), 'b'), null)
})

test('comparison does not mutate the original result', () => {
  const result = fixture()
  const before = JSON.stringify(result)
  getComparisonModel(result, context)
  assert.equal(JSON.stringify(result), before)
})
