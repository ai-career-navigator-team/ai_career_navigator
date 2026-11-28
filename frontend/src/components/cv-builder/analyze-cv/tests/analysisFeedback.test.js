import assert from 'node:assert/strict'
import test from 'node:test'
import { getFindingCounts, validateAnalysisResult } from '../analysisResultValidation.js'
import { createMockResult } from '../development/mockAnalysisResults.js'

const id = 'feedback-test'
const complete = variant => createMockResult(id, 'completed', variant)
const validate = result => validateAnalysisResult(result, id, result.status)

test('complete feedback and supplied optional metadata are retained', () => {
  const result = complete()
  const records = result.findings.records
  assert.equal(validate(result), result)
  assert.deepEqual(getFindingCounts(result.findings), { strength: 5, improvement: 8, critical: 2 })
  assert.equal(new Set(records.map(finding => finding.id)).size, 15)
  assert.deepEqual(records.filter(finding => finding.type === 'improvement').slice(0, 2).map(finding => finding.priority), ['high', 'medium'])
  assert.ok(records.some(finding => !finding.priority && !finding.evidence && !finding.recommendation))
  const custom = records.find(finding => finding.sectionId === 'custom-demo-research')
  assert.equal(custom.sectionLabel, 'ملاحظات البحث · 研究メモ')
  assert.equal(custom.evidence[0].excerpt, 'مثال اصطناعي\n架空の例')
})

test('malformed findings reject the entire report and suppress counts', () => {
  for (const variant of ['malformed', 'duplicate', 'invalid-priority', 'invalid-category']) {
    const result = complete(variant)
    assert.equal(validate(result), null)
    assert.equal(getFindingCounts(result.findings), null)
  }
  for (const patch of [
    { id: 'two words' }, { title: '' }, { description: {} }, { type: 'other' }, { sectionId: ' ' },
    { sectionLabel: 1 }, { recommendation: [] }, { priority: ['low'] }, { criterionId: 'unknown' },
    { criterionId: 'grammar_language.grammar' }, { evidence: {} }, { evidence: [null] },
    { evidence: [{}] }, { evidence: [{ excerpt: {} }] }, { evidence: [{ page: 0 }] },
    { evidence: [{ page: 1.5 }] }, { evidence: [{ page: '1' }] },
    { evidence: [{ criterionId: 'grammar_language.grammar' }] }
  ]) {
    const result = complete()
    Object.assign(result.findings.records[0], patch)
    assert.equal(validate(result), null, JSON.stringify(patch))
  }
  const result = complete()
  result.findings.records[0].evidence = [{ page: 1, criterionId: 'structure_formatting.organization' }]
  assert.equal(validate(result), result)
  assert.equal(validateAnalysisResult(result, 'another-run', 'completed'), null)
})

test('confirmed zero, unavailable and partial feedback remain distinct', () => {
  const empty = complete('empty')
  const noCritical = complete('no-critical')
  const unavailable = complete('unavailable')
  const partial = createMockResult(id, 'partial')
  for (const result of [empty, noCritical, unavailable, partial]) assert.equal(validate(result), result)
  assert.deepEqual(getFindingCounts(empty.findings), { strength: 0, improvement: 0, critical: 0 })
  assert.deepEqual(getFindingCounts(noCritical.findings), { strength: 5, improvement: 8, critical: 0 })
  assert.equal(getFindingCounts(unavailable.findings), null)
  assert.equal(getFindingCounts(partial.findings), null)
  assert.equal(partial.findings.records.length, 2)
  assert.equal(validate({ ...empty, findings: { status: 'complete' } }), null)
  assert.equal(validate({ ...empty, findings: { status: 'unavailable', records: [] } }), null)
})
