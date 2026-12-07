import test from 'node:test'
import assert from 'node:assert/strict'

import {
  validateOptimizationResult,
  getPotentialImprovement,
  getOptimizationSummary,
} from './optimizationResultValidation.js'

const context = {
  workspaceId: 'test-workspace',
  sourceId: 'test-cv',
  operationId: 'test-operation',
  sectionIds: ['summary'],
  allowDemo: false,
}

function fixture() {
  return {
    schemaVersion: 1,
    workspaceId: context.workspaceId,
    sourceId: context.sourceId,
    operationId: context.operationId,
    status: 'completed',
    provenance: 'live',
    overall: {
      original: 65,
      projected: 85,
    },
    categories: [
      {
        id: 'ats',
        original: 60,
        projected: 80,
      },
    ],
    sections: [
      {
        id: 'summary',
        original: 65,
        projected: 85,
        status: 'needs_improvement',
      },
    ],
    findings: [
      {
        id: 'finding-1',
        type: 'improvement',
        sectionId: 'summary',
        title: 'Improve clarity',
        description: 'Clarify existing content.',
        evidence: 'Synthetic test evidence.',
        priority: 'high',
      },
    ],
  }
}

test('accepts a valid optimization result', () => {
  const result = fixture()
  assert.deepEqual(
    validateOptimizationResult(result, context),
    result
  )
})

test('calculates potential improvement', () => {
  assert.equal(
    getPotentialImprovement(fixture().overall),
    20
  )
})

test('preserves unavailable scores', () => {
  assert.equal(
    getPotentialImprovement({
      original: 65,
      projected: null,
    }),
    null
  )
})

test('rejects invalid scores', () => {
  for (const score of [-1, 101, NaN, Infinity, '85']) {
    const result = fixture()
    result.overall.projected = score
    assert.equal(
      validateOptimizationResult(result, context),
      null
    )
  }
})

for (const field of [
  'workspaceId',
  'sourceId',
  'operationId',
]) {
  test(`rejects mismatched ${field}`, () => {
    const result = fixture()
    result[field] = 'different-id'
    assert.equal(
      validateOptimizationResult(result, context),
      null
    )
  })
}

test('rejects demo results in production context', () => {
  const result = fixture()
  result.provenance = 'demo'

  assert.equal(
    validateOptimizationResult(result, context),
    null
  )

  assert.ok(
    validateOptimizationResult(result, {
      ...context,
      allowDemo: true,
    })
  )
})

test('rejects unknown categories', () => {
  const result = fixture()
  result.categories[0].id = 'unknown'
  assert.equal(
    validateOptimizationResult(result, context),
    null
  )
})

test('rejects duplicate categories', () => {
  const result = fixture()
  result.categories.push({
    ...result.categories[0],
  })
  assert.equal(
    validateOptimizationResult(result, context),
    null
  )
})

test('rejects invalid priorities', () => {
  const result = fixture()
  result.findings[0].priority = 'urgent'
  assert.equal(
    validateOptimizationResult(result, context),
    null
  )
})

test('rejects unselected sections', () => {
  const result = fixture()
  result.sections[0].id = 'education'
  assert.equal(
    validateOptimizationResult(result, context),
    null
  )
})

test('derives summary from validated findings', () => {
  assert.deepEqual(
    getOptimizationSummary(fixture(), context),
    {
      totalRecommendations: 1,
      high: 1,
      medium: 0,
      low: 0,
      sectionsEvaluated: 1,
      sectionsNeedingImprovement: 1,
      sectionsWithoutChanges: 0,
      partial: false,
    }
  )
})

test('preserves genuine zero scores', () => {
  const result = fixture()
  result.overall.original = 0

  assert.ok(
    validateOptimizationResult(result, context)
  )

  assert.equal(
    getPotentialImprovement(result.overall),
    85
  )
})

test('rejects findings for unavailable sections', () => {
  const result = fixture()

  result.sections[0] = {
    id: 'summary',
    original: null,
    projected: null,
    status: 'unavailable',
  }

  assert.equal(
    validateOptimizationResult(result, context),
    null
  )
})

test('identifies partial results', () => {
  const result = fixture()
  result.status = 'partial'
  result.overall.projected = null

  assert.equal(
    getOptimizationSummary(result, context).partial,
    true
  )

  assert.equal(
    getPotentialImprovement(result.overall),
    null
  )
})
