import assert from 'node:assert/strict'
import test from 'node:test'
import { standardSections } from '../../create-cv/studio/sections/sectionCatalog.js'
import { getFindingCounts, getSectionCounts, validateAnalysisResult } from '../analysisResultValidation.js'
import { createMockResult } from '../development/mockAnalysisResults.js'

const attempt = 'section-test'
const fixture = variant => createMockResult(attempt, 'completed', undefined, variant)
const validate = (result, visibleIds) => validateAnalysisResult(result, attempt, result.status, visibleIds)

test('complete demonstration preserves document order, section scores and existing finding totals', () => {
  const result = fixture()
  assert.equal(validate(result), result)
  assert.deepEqual(result.sections.records.map(record => [record.sectionType, record.score]), [
    ['personal', 95], ['summary', 65], ['experience', 75], ['education', 92], ['skills', 70],
    ['languages', 90], ['certifications', 85], ['projects', 88], ['volunteering', 82]
  ])
  assert.deepEqual(getSectionCounts(result.sections), { analyzed: 9, strong: 6, needImprovement: 3 })
  assert.deepEqual(getFindingCounts(result.findings), { strength: 5, improvement: 8, critical: 2 })
  assert.equal(Math.round(result.overall.score), 78)
  assert.deepEqual(result.categories.map(category => category.score), [85, 72, 90, 65, 75, 81])
})

test('all standard section types, multiple custom instances and unknown types preserve supplied identity and labels', () => {
  const result = fixture('custom')
  for (const sectionType of ['awards', 'publications', 'interests', 'references']) {
    result.sections.records.push({
      id: 'demo-section-' + sectionType, sectionId: sectionType, sectionType, label: standardSections[sectionType].title,
      presence: 'present', availability: 'not_applicable'
    })
  }
  const { records } = result.sections
  assert.equal(validate(result), result)
  assert.deepEqual(records.filter(record => Object.hasOwn(standardSections, record.sectionType)).map(record => record.sectionType),
    Object.keys(standardSections))
  assert.equal(records[1].label, '职业概况 · Profil professionnel')
  assert.equal(records[9].label, records[10].label)
  assert.notEqual(records[9].sectionId, records[10].sectionId)
  assert.equal(records[11].sectionType, 'research-notes')
  const visibleIds = new Set(records.map(record => record.sectionId).filter(Boolean))
  assert.equal(validate(result, visibleIds), result)
  visibleIds.delete(records[9].sectionId)
  assert.equal(validate(result, visibleIds), null)
  visibleIds.add(records[9].sectionId)
  records[9].evidence[0].sectionId = 'hidden-instance'
  assert.equal(validate(result, visibleIds), null)
})

test('finite scores and classifications stay consistent with the displayed score', () => {
  for (const [score, classification] of [
    [0, 'significant_improvement_needed'], [49.49, 'significant_improvement_needed'], [49.5, 'needs_improvement'],
    [69.5, 'good'], [79.49, 'good'], [79.5, 'very_good'], [89.5, 'excellent'], [100, 'excellent']
  ]) {
    const result = fixture()
    Object.assign(result.sections.records[0], { score, classification })
    assert.equal(validate(result), result)
    assert.equal(getSectionCounts(result.sections).strong, score >= 79.5 ? 6 : 5)
  }
  for (const patch of [
    { score: -1 }, { score: 101 }, { score: NaN }, { score: Infinity }, { score: '95' },
    { score: null }, { classification: 'unknown' }, { classification: 'good' }, { availability: 'unable' },
    { presence: 'hidden' }, { assessment: 'missing_recommended' }, { id: 'invalid id' }, { label: '' }
  ]) {
    const result = fixture()
    Object.assign(result.sections.records[0], patch)
    assert.equal(validate(result), null)
  }
})

test('coverage, completed empty results and unscored records are distinct', () => {
  const optional = fixture('optional')
  assert.equal(validate(optional), optional)
  assert.deepEqual(getSectionCounts(optional.sections), getSectionCounts(fixture().sections))
  const partial = fixture('partial')
  assert.equal(validate(partial), partial)
  assert.deepEqual(getSectionCounts(partial.sections), { analyzed: 2, strong: 1, needImprovement: 1 })
  const empty = fixture('empty')
  assert.equal(validate(empty), empty)
  assert.deepEqual(getSectionCounts(empty.sections), { analyzed: 0, strong: 0, needImprovement: 0 })
  const unavailable = fixture('unavailable')
  assert.equal(validate(unavailable), unavailable)
  assert.equal(getSectionCounts(unavailable.sections), null)
  const oldResult = fixture()
  delete oldResult.sections
  delete oldResult.recommendations
  assert.equal(validate(oldResult), oldResult)
  assert.equal(getSectionCounts(oldResult.sections), null)
  delete partial.recommendations
  partial.sections.records = partial.sections.records.slice(2)
  assert.equal(validate(partial), partial)
  assert.equal(getSectionCounts(partial.sections), null)
  partial.sections.coverage = 'complete'
  assert.equal(validate(partial), null)
  unavailable.sections.records = []
  assert.equal(validate(unavailable), null)
  optional.sections.records[9].score = 0
  assert.equal(validate(optional), null)
})

test('section findings resolve against the same attempt with no duplicate findings or document sections', () => {
  const result = fixture()
  result.sections.records[0].findingIds = ['demo-clear-structure']
  assert.equal(validate(result), result)
  assert.deepEqual(getFindingCounts(result.findings), { strength: 5, improvement: 8, critical: 2 })
  assert.equal(validateAnalysisResult(result, 'previous-attempt', result.status), null)
  result.findings.records = result.findings.records.filter(finding => finding.id !== 'demo-clear-structure')
  assert.equal(validate(result), null)
  for (const variant of ['invalid-score', 'duplicate', 'invalid-reference', 'contradictory']) {
    assert.equal(validate(fixture(variant)), null, variant)
  }
  const duplicate = fixture()
  duplicate.sections.records[1].sectionId = duplicate.sections.records[0].sectionId
  assert.equal(validate(duplicate), null)
  for (const patch of [
    { strengths: [{ text: 42 }] }, { improvements: [{ text: 'Example', priority: 'urgent' }] },
    { evidence: [{ page: '2' }] }, { evidence: [{ criterionId: 'unknown' }] },
    { recommendation: [] }, { explanation: {} }, { recommendationIds: ['duplicate', 'duplicate'] },
    { findingIds: ['demo-clear-structure', 'demo-clear-structure'] }
  ]) {
    const malformed = fixture()
    Object.assign(malformed.sections.records[0], patch)
    assert.equal(validate(malformed), null)
  }
})
