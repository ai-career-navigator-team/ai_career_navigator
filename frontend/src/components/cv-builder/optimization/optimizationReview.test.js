import test from 'node:test'
import assert from 'node:assert/strict'
import {
  getReviewItems,
  getReviewCounts,
  validReplacement,
  applyReview,
} from './optimizationReviewModel.js'

const context = {
  workspaceId: 'review-workspace',
  sourceId: 'review-source',
  operationId: 'review-operation',
  sectionIds: ['summary'],
  allowDemo: true,
}

function fixture() {
  return {
    schemaVersion: 1,
    workspaceId: context.workspaceId,
    sourceId: context.sourceId,
    operationId: context.operationId,
    provenance: 'demo',
    status: 'completed',
    overall: { original: 60, projected: 80 },
    categories: [],
    sections: [{
      id: 'summary',
      original: 60,
      projected: 80,
      status: 'needs_improvement',
    }],
    findings: [{
      id: 'change-1',
      type: 'improvement',
      sectionId: 'summary',
      priority: 'high',
      title: 'Improve summary',
      description: 'Improve clarity.',
      evidence: 'Existing content.',
      suggestion: {
        categoryId: 'clarity',
        original: 'Original text.',
        suggested: 'Improved text.',
        explanation: 'Clearer writing.',
        expectedBenefit: 'Improved clarity.',
      },
    }],
  }
}

const source = {
  workspaceId: context.workspaceId,
  sourceId: context.sourceId,
  operationId: context.operationId,
  sections: {
    summary: 'Original text.',
    education: 'Unchanged.',
  },
}

const accepted = new Map([
  ['change-1', {
    status: 'accepted',
    text: 'Improved text.',
  }],
])

test('counts pending accepted and rejected decisions', () => {
  const items = getReviewItems(fixture(), context)

  assert.equal(getReviewCounts(items, new Map()).pending, 1)
  assert.equal(getReviewCounts(items, accepted).accepted, 1)

  assert.equal(getReviewCounts(items, new Map([
    ['change-1', { status: 'rejected' }],
  ])).rejected, 1)
})

test('rejects invalid replacement content', () => {
  for (const text of [
    '', '   ', null, 'Original text.', 'a'.repeat(10001),
  ]) {
    assert.equal(validReplacement(text, 'Original text.'), false)
  }
})

test('requires explicit confirmation', () => {
  assert.equal(
    applyReview(fixture(), context, source, accepted, false).ok,
    false
  )
})

test('preserves original and unaffected sections', () => {
  const before = JSON.stringify(source)
  const output = applyReview(
    fixture(), context, source, accepted, true
  )

  assert.equal(output.ok, true)
  assert.equal(output.workingCopy.sections.summary, 'Improved text.')
  assert.equal(output.workingCopy.sections.education, 'Unchanged.')
  assert.equal(JSON.stringify(source), before)
})

test('supports edited multilingual text', () => {
  const edited = new Map([
    ['change-1', {
      status: 'accepted',
      text: 'Texto melhorado — 你好',
    }],
  ])

  assert.equal(
    getReviewCounts(getReviewItems(fixture(), context), edited).edited,
    1
  )

  assert.equal(
    applyReview(fixture(), context, source, edited, true)
      .workingCopy.sections.summary,
    'Texto melhorado — 你好'
  )
})

test('rejects incorrect workspace source or operation', () => {
  for (const key of ['workspaceId', 'sourceId', 'operationId']) {
    assert.equal(
      applyReview(
        fixture(),
        context,
        { ...source, [key]: 'incorrect' },
        accepted,
        true
      ).ok,
      false
    )
  }
})

test('rejects pending reviews', () => {
  assert.equal(
    applyReview(fixture(), context, source, new Map(), true).ok,
    false
  )
})

test('rejects missing or ambiguous original text', () => {
  for (const summary of [
    'Different text.',
    'Original text. Original text.',
  ]) {
    assert.equal(
      applyReview(
        fixture(),
        context,
        { ...source, sections: { summary } },
        accepted,
        true
      ).ok,
      false
    )
  }
})

test('prevents reapplication to an applied working copy', () => {
  const first = applyReview(
    fixture(), context, source, accepted, true
  )

  assert.equal(
    applyReview(
      fixture(), context, first.workingCopy, accepted, true
    ).ok,
    false
  )
})

test('does not apply guidance-only recommendations', () => {
  const result = fixture()
  delete result.findings[0].suggestion

  assert.equal(
    getReviewCounts(getReviewItems(result, context), accepted).guidance,
    1
  )

  assert.equal(
    applyReview(result, context, source, accepted, true).ok,
    false
  )
})

test('does not modify real CVs', () => {
  const result = fixture()
  result.provenance = 'live'

  assert.equal(
    applyReview(result, context, source, accepted, true).ok,
    false
  )
})

test('rejects overlapping changes atomically', () => {
  const result = fixture()

  result.findings.push({
    ...result.findings[0],
    id: 'change-2',
  })

  const decisions = new Map(accepted)

  decisions.set('change-2', {
    status: 'accepted',
    text: 'Another version.',
  })

  assert.equal(
    applyReview(result, context, source, decisions, true).ok,
    false
  )

  assert.equal(source.sections.summary, 'Original text.')
})

test('rejects unknown suggestion decisions', () => {
  const decisions = new Map(accepted)

  decisions.set('unknown', {
    status: 'accepted',
    text: 'Unknown content.',
  })

  assert.equal(
    applyReview(fixture(), context, source, decisions, true).ok,
    false
  )
})

test('preserves rejected content when applying other changes', () => {
  const result = fixture()

  result.findings.push({
    ...result.findings[0],
    id: 'change-2',
    suggestion: {
      ...result.findings[0].suggestion,
      original: 'Keep this.',
      suggested: 'Replace this.',
    },
  })

  const decisions = new Map(accepted)
  decisions.set('change-2', { status: 'rejected' })

  const output = applyReview(
    result,
    context,
    {
      ...source,
      sections: {
        summary: 'Original text. Keep this.',
      },
    },
    decisions,
    true
  )

  assert.equal(output.ok, true)
  assert.equal(
    output.workingCopy.sections.summary,
    'Improved text. Keep this.'
  )
})

test('applies multiple non-overlapping changes safely', () => {
  const result = fixture()

  result.findings.push({
    ...result.findings[0],
    id: 'change-2',
    suggestion: {
      ...result.findings[0].suggestion,
      original: 'Second text.',
      suggested: 'Updated second text.',
    },
  })

  const decisions = new Map(accepted)

  decisions.set('change-2', {
    status: 'accepted',
    text: 'Updated second text.',
  })

  const output = applyReview(
    result,
    context,
    {
      ...source,
      sections: {
        summary: 'Original text. Second text.',
      },
    },
    decisions,
    true
  )

  assert.equal(output.ok, true)
  assert.equal(output.appliedCount, 2)
  assert.equal(
    output.workingCopy.sections.summary,
    'Improved text. Updated second text.'
  )
})
