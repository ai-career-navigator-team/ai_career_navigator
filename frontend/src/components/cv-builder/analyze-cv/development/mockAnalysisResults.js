import { rubricVersion, scoreCategories, scoreClassification } from '../analysisScoreCatalog.js'

const scores = [85, 72, 90, 65, 75, 81]
const score = value => ({ availability: 'available', score: value, classification: scoreClassification(value).id })
const findings = [['strength', 5], ['improvement', 8], ['critical', 2]].flatMap(([type, count]) =>
  Array.from({ length: count }, (_, index) => ({ id: 'demo-' + type + '-' + index, type })))

export function createMockResult(operationId, status) {
  const partial = status === 'partial'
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
    findings: partial ? { status: 'incomplete' } : { status: 'complete', records: findings.map(item => ({ ...item })) },
    summary: partial ? null : 'This synthetic summary illustrates how an analysis report might describe clear formatting and how it might identify opportunities to make skills more specific. It does not evaluate the selected CV.'
  }
}
