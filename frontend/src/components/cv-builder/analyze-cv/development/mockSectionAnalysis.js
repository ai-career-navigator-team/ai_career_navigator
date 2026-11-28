import { standardSections } from '../../create-cv/studio/sections/sectionCatalog.js'
import { scoreClassification } from '../analysisScoreCatalog.js'

const examples = [
  ['personal', 95], ['summary', 65], ['experience', 75], ['education', 92], ['skills', 70],
  ['languages', 90], ['certifications', 85], ['projects', 88], ['volunteering', 82]
]

const score = value => ({ availability: 'available', score: value, classification: scoreClassification(value).id })

export function createMockSectionAnalysis(variant, findings) {
  const records = examples.map(([sectionType, value]) => ({
    id: 'demo-section-' + sectionType,
    sectionId: sectionType,
    sectionType,
    label: standardSections[sectionType].title,
    presence: 'present',
    ...score(value)
  }))
  const [, summary, experience] = records
  const findingIds = new Set(findings?.records?.map(record => record.id))
  summary.assessment = 'needs_improvement'
  summary.findingIds = ['demo-summary'].filter(id => findingIds.has(id))
  experience.assessment = 'needs_improvement'
  experience.explanation = 'The synthetic experience section separates roles clearly but gives limited context about results.'
  experience.strengths = [{ text: 'The synthetic entries identify each role and employer.' }]
  experience.improvements = [{
    text: 'Clarify which parts of the reporting project the example role owned.',
    priority: 'medium',
    evidence: [{ excerpt: 'Synthetic section excerpt\nAssisted with the monthly report.', sectionId: 'experience', page: 2 }]
  }]
  experience.findingIds = ['demo-clear-structure', 'demo-measurable-impact'].filter(id => findingIds.has(id))

  switch (variant) {
    case 'partial':
      return { coverage: 'incomplete', records: [
        ...records.slice(0, 2),
        { id: 'demo-section-education', sectionId: 'education', sectionType: 'education', label: 'Education',
          presence: 'present', availability: 'unable', explanation: 'The synthetic education evaluation is unavailable.' },
        { id: 'demo-section-languages', sectionId: 'languages', sectionType: 'languages', label: 'Languages',
          presence: 'present', availability: 'pending' }
      ] }
    case 'optional':
      records.push(
        { id: 'demo-section-publications', sectionType: 'publications', label: 'Publications', presence: 'absent',
          availability: 'not_applicable', assessment: 'missing_recommended',
          explanation: 'The synthetic example mentions published work without a dedicated section.',
          recommendation: 'List the cited publications in a dedicated section if they are relevant to the intended role.' },
        { id: 'demo-section-references', sectionType: 'references', label: 'References',
          presence: 'absent', availability: 'not_applicable',
          explanation: 'References are outside the scope of this synthetic evaluation.' }
      )
      break
    case 'custom': {
      const label = 'ملاحظات البحث · 研究メモ · ' + '長い研究見出し'.repeat(16)
      summary.label = '职业概况 · Profil professionnel'
      records.push(
        { id: 'demo-section-custom-a', sectionId: 'custom-demo-research', sectionType: 'custom', label,
          presence: 'present', ...score(83), evidence: [{ excerpt: 'مثال اصطناعي\n架空の例', sectionLabel: label }] },
        { id: 'demo-section-custom-b', sectionId: 'custom-demo-notes', sectionType: 'custom', label,
          presence: 'present', ...score(79) },
        { id: 'demo-section-extracted', sectionType: 'research-notes', label: 'Research notes',
          presence: 'present', ...score(80) }
      )
      break
    }
    case 'unavailable': return { coverage: 'unavailable' }
    case 'empty': return { coverage: 'complete', records: [] }
    case 'invalid-score': summary.score = 101; break
    case 'duplicate': records.push(summary); break
    case 'invalid-reference': summary.findingIds = ['another-attempt-finding']; break
    case 'contradictory': summary.presence = 'absent'; break
  }
  return { coverage: 'complete', records }
}
