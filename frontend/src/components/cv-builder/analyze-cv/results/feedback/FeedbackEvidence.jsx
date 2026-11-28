import { scoreCategories } from '../../analysisScoreCatalog'

export default function FeedbackEvidence({ evidence, category }) {
  if (!evidence?.length) return null
  return (
    <div>
      <h4>Evidence</h4>
      <ul className="analysis-feedback-evidence">
        {evidence.map((entry, index) => {
          const criteria = category ? [category] : scoreCategories
          const criterion = entry.criterionId && criteria.flatMap(group => group.criteria).find(item => item.id === entry.criterionId)
          return (
            <li key={index}>
              {entry.excerpt && <blockquote dir="auto">{entry.excerpt}</blockquote>}
              {entry.explanation && <p dir="auto">{entry.explanation}</p>}
              <dl className="analysis-feedback-references">
                {(entry.sectionLabel || entry.sectionId) && <div><dt>Section</dt><dd dir="auto">{entry.sectionLabel ?? entry.sectionId}</dd></div>}
                {entry.page != null && <div><dt>Page</dt><dd>{entry.page}</dd></div>}
                {criterion && <div><dt>Criterion</dt><dd>{criterion.label}</dd></div>}
              </dl>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
