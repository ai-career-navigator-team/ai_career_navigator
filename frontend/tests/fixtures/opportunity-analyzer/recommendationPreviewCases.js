import { buildRecommendations } from '../../../src/services/opportunity-analyzer/recommendations.js'

export const recommendationPreviewLabels = {
  multiple: 'Multiple categories', high: 'High-priority recommendations', empty: 'Empty recommendations',
  partial: 'Partial information', invalid: 'Invalid payload', unavailable: 'Unavailable recommendations'
}

const examples = [
  ['documents', 'required', 'Applicants must provide a writing sample.'],
  ['technical', 'required', 'Applicants must demonstrate SQL experience.'],
  ['experience', 'preferred', 'Experience preparing research reports is preferred.'],
  ['responsibilities', 'unspecified', 'The role includes presenting findings to the team.'],
  ['education', 'required', 'Applicants must hold a relevant undergraduate degree.'],
  ['language', 'preferred', 'Intermediate Portuguese is preferred.'],
  ['research', 'unspecified', 'The opportunity mentions research into coastal ecosystems.']
]

export function createRecommendationPreviewCase(scenario = 'multiple') {
  const rows = scenario === 'empty' ? [] : scenario === 'high' ? examples.filter(row => row[1] === 'required') :
    scenario === 'partial' ? examples.slice(0, 2) : examples
  const evidence = rows.map(([, , text]) => ({ type: 'description', certainty: 'explicit', text }))
  const items = rows.map(([category, importance, description], index) => ({
    id: `preview-${category}`, category, importance, description,
    provenance: 'explicit_source', certainty: 'explicit', evidenceRefs: [index]
  }))
  const data = buildRecommendations(items)
  if (scenario === 'invalid') data.items[0].action = 'invalid-preview-action'
  const partial = scenario === 'partial'
  return {
    requirements: {
      sectionId: 'requirements', status: partial ? 'partial' : 'available',
      data: { schemaVersion: 1, items }, evidence
    },
    section: {
      sectionId: 'recommendations', status: partial ? 'partial' : scenario === 'unavailable' ? 'unavailable' : 'available',
      data: scenario === 'unavailable' ? null : data, evidence: [], warnings: [],
      limitations: partial ? ['Only part of the synthetic opportunity description was available.'] : []
    }
  }
}
