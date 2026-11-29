import { useId } from 'react'
import { getSectionCounts } from '../../analysisResultValidation'
import SectionAnalysisCard from './SectionAnalysisCard'

const metrics = [
  ['analyzed', 'Sections Analyzed'],
  ['strong', 'Strong Sections'],
  ['needImprovement', 'Need Improvement']
]

export default function SectionAnalysis({ sections, findings, onOpenFeedback, recommendations, onOpenRecommendations }) {
  const headingId = useId()
  const records = sections?.records ?? []
  const counts = getSectionCounts(sections)
  const incomplete = sections?.coverage === 'incomplete'
  const unavailable = !sections || sections.coverage === 'unavailable'
  const recommendedSections = new Set(recommendations?.flatMap(record => record.sectionIds ?? []))
  const findingById = new Map(findings?.records?.map(finding => [finding.id, finding]))

  return (
    <section className="analysis-sections" aria-labelledby={headingId}>
      <h2 id={headingId}>Section-by-Section Analysis</h2>
      <p>Discover how each section of your CV performs.</p>
      {incomplete && <div className="analysis-feedback-message">
        <h3>Partial section analysis available</h3>
        <p>{counts ? 'Some sections have been evaluated, but the analysis is incomplete.' : 'Section evaluation coverage is incomplete.'}</p>
      </div>}
      <dl className="analysis-section-metrics">
        {metrics.map(([id, label]) => (
          <div key={id}>
            <dt>{label}</dt>
            <dd>{counts ? <>{counts[id]}{incomplete && <small> · Partial</small>}</> : 'Count unavailable'}</dd>
          </div>
        ))}
      </dl>
      {unavailable && <div className="analysis-feedback-message">
        <h3>Section analysis unavailable</h3>
        <p>Individual section evaluations are not available for this analysis.</p>
      </div>}
      {!unavailable && !incomplete && !records.length && <div className="analysis-feedback-message">
        <h3>No section evaluations</h3>
        <p>This result contains no individual section evaluations.</p>
      </div>}
      {records.map(record => (
        <SectionAnalysisCard key={record.id} record={record} onOpenFeedback={onOpenFeedback}
          onOpenRecommendations={recommendedSections.has(record.sectionId ?? record.id)
            ? () => onOpenRecommendations(record.sectionId ?? record.id) : undefined}
          relatedFindings={(record.findingIds ?? []).map(id => findingById.get(id))} />
      ))}
    </section>
  )
}
