import { useId } from 'react'
import { ChevronDown, CircleAlert, CircleCheck, TrendingUp } from 'lucide-react'
import { findingPriorities } from '../../analysisResultValidation'
import { scoreCategories } from '../../analysisScoreCatalog'
import FeedbackEvidence from './FeedbackEvidence'

const icons = { strength: CircleCheck, improvement: TrendingUp, critical: CircleAlert }

export default function FeedbackCard({ finding, expanded, onToggle, triggerRef }) {
  const id = useId()
  const category = scoreCategories.find(item => item.id === finding.categoryId)
  const criterion = category.criteria.find(item => item.id === finding.criterionId)
  const Icon = icons[finding.type]
  const priority = findingPriorities[finding.priority]

  return (
    <article className="analysis-feedback-card" data-kind={finding.type}>
      <h3>
        <button ref={triggerRef} type="button" className="analysis-feedback-trigger" aria-expanded={expanded}
          aria-controls={id} onClick={onToggle}>
          <Icon className="analysis-feedback-icon" size={19} aria-hidden="true" />
          <span className="analysis-feedback-label">
            <span dir="auto">{finding.title}</span>
            <small>{category.label}</small>
          </span>
          {priority && <span className="analysis-feedback-priority" data-priority={finding.priority}>{priority} priority</span>}
          <ChevronDown size={17} aria-hidden="true" className="analysis-feedback-chevron" />
        </button>
      </h3>
      <div id={id} className="analysis-feedback-body" hidden={!expanded}>
        {expanded && <>
          <div><h4>Analysis</h4><p dir="auto">{finding.description}</p></div>
          {(finding.sectionLabel || finding.sectionId) && <div><h4>Related Section</h4><p dir="auto">{finding.sectionLabel ?? finding.sectionId}</p></div>}
          {criterion && <div><h4>Evaluation Criterion</h4><p>{criterion.label}</p></div>}
          <FeedbackEvidence evidence={finding.evidence} category={category} />
          {priority && <div><h4>Priority</h4><p>{priority}</p></div>}
          {finding.recommendation && <div className="analysis-feedback-recommendation">
            <h4>Recommendation</h4><p dir="auto">{finding.recommendation}</p>
          </div>}
        </>}
      </div>
    </article>
  )
}
