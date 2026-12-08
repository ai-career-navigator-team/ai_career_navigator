import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calculateCompatibility } from './compatibility.js'
import { validateCompatibilityPayload } from './compatibilityValidation.js'
import { createAnalysisEngine } from './engine.js'
import { createAnalyzerDraft } from '../opportunityAnalyzerConfiguration.js'
import { createTestAnalysisProvider } from '../../../tests/fixtures/opportunity-analyzer/testProvider.js'
const requirements = [{ id: 'sql', category: 'technical', importance: 'required' }]
const evidence = [{ type: 'authorized_profile', sourceId: 'skills', text: 'SQL', certainty: 'explicit' }]
const trusted = [{ ...evidence[0], authorized: true, available: true }]
const payload = (status = 'matched', refs = [0]) => {
  const comparisons = [{ requirementId: 'sql', status, explanation: 'Illustrative comparison.', profileEvidenceRefs: refs }]
  return { schemaVersion: 1, comparisons, summary: calculateCompatibility(requirements, comparisons) }
}
test('trusted synthetic evidence supports a typed comparison', () => assert.equal(validateCompatibilityPayload(payload(), requirements, evidence, trusted), true))
test('provider evidence alone cannot establish authorization', () => assert.equal(validateCompatibilityPayload(payload(), requirements, evidence), false))
test('revoked evidence cannot support a comparison', () => assert.equal(validateCompatibilityPayload(payload(), requirements, evidence, [{ ...trusted[0], revoked: true }]), false))
test('confirmed mismatch requires evidence', () => assert.equal(validateCompatibilityPayload(payload('not_matched', []), requirements, evidence, trusted), false))
test('unknown without evidence is valid and unscored', () => assert.equal(validateCompatibilityPayload(payload('unknown', []), requirements, [], []), true))
test('arbitrary scores are rejected', () => { const data = payload(); data.summary.score = 99; assert.equal(validateCompatibilityPayload(data, requirements, evidence, trusted), false) })
test('invalid evidence reference is rejected', () => assert.equal(validateCompatibilityPayload(payload('matched', [1]), requirements, evidence, trusted), false))
test('unsafe explanations are rejected', () => { const data = payload(); data.comparisons[0].explanation = '<script>'; assert.equal(validateCompatibilityPayload(data, requirements, evidence, trusted), false) })
test('complete analysis without profile access reports insufficient information', async () => {
  const engine = createAnalysisEngine({ provider: createTestAnalysisProvider() })
  const { state } = await engine.start({ ...createAnalyzerDraft(), mode: 'complete', description: 'A sample research opportunity requiring technical and communication skills.' })
  assert.equal(state.status, 'partial')
  assert.equal(state.result.sections.compatibility.status, 'insufficient_information')
  engine.dispose()
})
test('provider cannot fabricate a personalized result', async () => {
  const base = createTestAnalysisProvider()
  const engine = createAnalysisEngine({ provider: { ...base, async analyze(request) {
    const response = await base.analyze(request)
    Object.assign(response.result.sections.compatibility, { status: 'available', data: payload() })
    response.result.status = 'completed'
    return response
  } } })
  const { state } = await engine.start({ ...createAnalyzerDraft(), mode: 'complete', description: 'A sample research opportunity requiring technical and communication skills.' })
  assert.equal(state.error.code, 'invalid_response')
  engine.dispose()
})
