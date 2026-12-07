import { useState, useId } from 'react'
import AnalysisSection, { ClaimProvenance } from './AnalysisSection.jsx'
import { validateRequirementsPayload } from '../../../services/opportunity-analyzer/sectionPayloads.js'
import { validateUnassessedReview, relevantRequirements, skillPriority } from '../../../services/opportunity-analyzer/gapEligibility.js'
import { REQUIREMENT_CATEGORIES, REQUIREMENT_IMPORTANCE } from '../../../services/opportunity-analyzer/sectionRelevance.js'
import './gapEligibilityReview.css'

export default function GapEligibilityReview({ kind, section, requirements }) {
  const [filter, setFilter] = useState('all')
  const filterId = useId()
  const skills = kind === 'skillGaps'
  const title = skills ? 'Skill Gap Analysis' : 'Eligibility Analysis'
  const active = ['available','partial'].includes(section?.status)
  let supported = false
  let rows = []
  try {
    supported = ['skillGaps','eligibility'].includes(kind) && section?.sectionId === kind &&
      Array.isArray(section.evidence) && section.evidence.length === 0 &&
      (active ? section.status === 'partial' && ['available','partial'].includes(requirements?.status) &&
        validateRequirementsPayload(requirements.data, requirements.evidence) &&
        validateUnassessedReview(kind, section.data, requirements.data.items) : section.data === null)
    if (supported && active) rows = relevantRequirements(kind, requirements.data.items)
  } catch { supported = false }
  const visible = rows.filter(r => filter === 'all' || r.importance === filter)
  return <AnalysisSection title={title} section={section} supported={supported}>
    <div className="gap-review">
      <p role="status">{skills ? 'Skills are not yet assessed.' : 'Eligibility not yet determined.'} Authorized profile information is required. Missing information is not a negative result.</p>
      <div className="gap-review-counts">
        <div><strong>{rows.length}</strong><span>Identified criteria</span></div>
        <div><strong>{rows.filter(r => r.importance === 'required').length}</strong><span>Required</span></div>
        {skills && <div><strong>{rows.filter(r => r.importance === 'preferred').length}</strong><span>Preferred</span></div>}
      </div>
      {skills && <div className="opportunity-analyzer-field"><label htmlFor={filterId}>Requirement importance</label><select id={filterId} value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All criteria</option>{Object.entries(REQUIREMENT_IMPORTANCE).map(([id,label]) => <option key={id} value={id}>{label}</option>)}</select></div>}
      {!rows.length ? <p>No relevant criteria were identified in the supplied requirements. This does not confirm eligibility or skill readiness.</p> : !visible.length ? <p>No criteria match this filter.</p> : <ul className="gap-review-list">{visible.map(r => <li key={r.id}>
        <div className="gap-review-row"><strong>{r.description}</strong><span className="opportunity-analysis-status">{skills ? 'Not assessed' : 'Unknown'}</span></div>
        <p>{REQUIREMENT_CATEGORIES[r.category]} · {REQUIREMENT_IMPORTANCE[r.importance]}{skills && ` · Priority: ${skillPriority(r)}`}</p>
        <ClaimProvenance claim={r}/>
        {r.evidenceRefs.length > 0 && <details><summary>Requirement evidence</summary><ul>{r.evidenceRefs.map(ref => <li key={ref}>{requirements.evidence[ref].text}</li>)}</ul></details>}
      </li>)}</ul>}
      <p>Criteria are limited to the supplied opportunity information. Confirm official requirements with the organizer.</p>
    </div>
  </AnalysisSection>
}
