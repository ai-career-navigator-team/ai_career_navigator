import assert from 'node:assert/strict'
import test from 'node:test'
import { analysisReducer, initialAnalysis } from '../analysisReducer.js'
import { getFindingCounts, validateAnalysisResult } from '../analysisResultValidation.js'
import { scoreCategories, scoreClassification } from '../analysisScoreCatalog.js'
import { createMockResult } from '../development/mockAnalysisResults.js'
import { runMockAnalysis } from '../development/mockAnalysisService.js'

const attempt = 'test-attempt'
const completed = () => createMockResult(attempt, 'completed')
const validate = value => validateAnalysisResult(value, attempt, value?.status)

test('rubric order, unique IDs, memberships and weights', () => {
  assert.deepEqual(scoreCategories.map(item => item.id), [
    'ats_compatibility', 'content_quality', 'structure_formatting', 'skills_relevance',
    'impact_achievements', 'grammar_language'
  ])
  assert.equal(scoreCategories.reduce((total, item) => total + item.weight, 0), 100)
  const ids = scoreCategories.flatMap(item => item.criteria.map(criterion => criterion.id))
  assert.equal(new Set(ids).size, ids.length)
  for (const category of scoreCategories) {
    assert.equal(category.criteria.reduce((total, criterion) => total + criterion.max, 0), 100)
    assert.ok(category.criteria.every(criterion => criterion.id.startsWith(category.id + '.')))
  }
})

test('score boundaries are classified by the displayed rounded score', () => {
  for (const [score, classification] of [
    [0, 'significant_improvement_needed'], [49.49, 'significant_improvement_needed'],
    [49.5, 'needs_improvement'], [69.5, 'good'], [79.5, 'very_good'],
    [89.5, 'excellent'], [100, 'excellent']
  ]) {
    assert.equal(scoreClassification(score).id, classification)
    const result = completed()
    Object.assign(result.overall, { score, classification })
    assert.ok(validate(result))
  }
  for (const score of [-1, 100.01, NaN, Infinity, '78', null]) {
    const result = completed()
    result.overall.score = score
    assert.equal(validate(result), null)
  }
})

test('malformed score, rubric, criterion, metadata and attempt values are rejected', () => {
  const [ats, content] = scoreCategories
  const criterion = { id: ats.criteria[0].id, points: 25 }
  const valid = completed()
  valid.categories[0].criteria = [criterion]
  assert.ok(validate(valid))
  for (const mutate of [
    result => { result.schemaVersion = 2 },
    result => { result.rubricVersion = 2 },
    result => { result.operationId = 'earlier-attempt' },
    result => { result.provenance = 'unknown' },
    result => { result.completedAt = '2026-02-30T00:00:00.000Z' },
    result => { result.summary = { html: '<p>test</p>' } },
    result => { result.overall.classification = 'excellent' },
    result => { result.overall.classification = 'unknown' },
    result => { result.overall.authoritative = false },
    result => { result.categories[0].id = 'unknown' },
    result => { result.categories[1] = result.categories[0] },
    result => { result.categories.pop() },
    result => { result.categories[0].nominalWeight = 24 },
    result => { result.categories[0].effectiveWeight = 101 },
    result => { result.categories[0].criteria = [{ ...criterion, points: 25.01 }] },
    result => { result.categories[0].criteria = [{ ...criterion, id: 'unknown' }] },
    result => { result.categories[0].criteria = [{ ...criterion, id: content.criteria[0].id }] },
    result => { result.categories[0].criteria = [criterion, criterion] }
  ]) {
    const result = completed()
    mutate(result)
    assert.equal(validate(result), null)
  }
  assert.equal(validate(null), null)
})

test('partial and unavailable evaluations stay distinct from zero', () => {
  const result = createMockResult(attempt, 'partial')
  assert.ok(validate(result))
  assert.equal(getFindingCounts(result.findings), null)
  assert.deepEqual(result.categories.slice(3).map(item => item.availability), ['not_applicable', 'unable', 'pending'])
  assert.equal(result.summary, null)
  result.overall = completed().overall
  assert.equal(validate(result), null)

  const complete = completed()
  complete.categories[3] = { id: scoreCategories[3].id, nominalWeight: 15, effectiveWeight: 0, availability: 'not_applicable' }
  complete.overall = { availability: 'unable' }
  assert.ok(validate(complete))
  complete.categories[3].availability = 'pending'
  assert.equal(validate(complete), null)
  complete.categories[3] = { ...completed().categories[3], score: undefined }
  assert.equal(validate(complete), null)
})

test('findings use unique validated records and require confirmed completeness', () => {
  const result = completed()
  assert.deepEqual(getFindingCounts(result.findings), { strength: 5, improvement: 8, critical: 2 })
  assert.deepEqual(getFindingCounts({ status: 'complete', records: [] }), { strength: 0, improvement: 0, critical: 0 })
  assert.equal(getFindingCounts(undefined), null)
  assert.equal(getFindingCounts({ status: 'incomplete', records: result.findings.records }), null)
  result.findings.records.push(result.findings.records[0])
  assert.equal(validate(result), null)
  result.findings.records.pop()
  result.findings.records[0] = { id: 'invalid', type: 'unsupported' }
  assert.equal(validate(result), null)
})

test('mock completion payloads and reducer reject stale or cancelled outcomes', async () => {
  for (const scenario of ['success', 'partial', 'malformed']) {
    let terminal
    await runMockAnalysis({
      scenario, operationId: attempt, signal: new AbortController().signal, delayMs: 0,
      emit: event => { terminal = event }
    })
    assert.equal(Boolean(validate(terminal.result)), scenario !== 'malformed')
  }
  const running = analysisReducer(analysisReducer(initialAnalysis, { type: 'start', id: attempt }),
    { type: 'running', id: attempt })
  const completion = { type: 'completed', id: attempt, result: completed() }
  assert.equal(analysisReducer(running, completion).status, 'completed')
  const cancelling = analysisReducer(running, { type: 'cancelling', id: attempt })
  const cancelled = analysisReducer(cancelling, { type: 'cancelled', id: attempt })
  assert.equal(analysisReducer(cancelled, completion), cancelled)
  const retry = analysisReducer(cancelled, { type: 'start', id: 'retry' })
  assert.equal(analysisReducer(retry, completion), retry)
})
