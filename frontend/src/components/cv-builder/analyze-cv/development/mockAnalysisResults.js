import { mockRecommendations } from './mockRecommendations.js'
import { createMockSectionAnalysis } from './mockSectionAnalysis.js'
import { createMockFindings } from './mockAnalysisFindings.js'
import { rubricVersion, scoreCategories, scoreClassification } from '../analysisScoreCatalog.js'

const scores = [85, 72, 90, 65, 75, 81]
const score = value => ({ availability: 'available', score: value, classification: scoreClassification(value).id })
export function createMockResult(operationId, status, findingsVariant, sectionsVariant, recommendationVariant) {
  const partial = status === 'partial'
  const findings = createMockFindings(findingsVariant ?? (partial ? 'partial' : 'complete'))
  const sections = createMockSectionAnalysis(sectionsVariant ?? (partial ? 'partial' : 'complete'), findings)
  const unavailable = [{ availability: 'not_applicable' }, { availability: 'unable' }, { availability: 'pending' }]
  return {
    schemaVersion: 1, rubricVersion, operationId, status, provenance: 'demo', completedAt: new Date().toISOString(),
    overall: partial ? { availability: 'unable' } : {
      ...score(78.25), authoritative: true,
      summary: 'Demonstration score for a synthetic CV with a solid foundation and opportunities for improvement.'
    },
    categories: scoreCategories.map(({ id, weight }, index) => ({
      id, nominalWeight: weight, ...(partial && index >= 3 ? unavailable[index - 3] : score(scores[index]))
    })),
    findings,
    sections,
    recommendations: mockRecommendations(operationId, recommendationVariant ?? (partial ? 'partial' : sectionsVariant === 'custom' ? 'custom' : undefined), sections, findings),
    summary: partial ? null : 'This synthetic summary illustrates how an analysis report might describe clear formatting and how it might identify opportunities to make skills more specific. It does not evaluate the selected CV.'
  }
}
