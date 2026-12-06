import { useState, useId } from 'react'
import AnalysisSection from './AnalysisSection'
import { validateCompatibilityPayload } from '../../../services/opportunity-analyzer/compatibilityValidation.js'
import { compatibilityDimension, getCompatibilitySources, MATCH_STATUSES } from '../../../services/opportunity-analyzer/compatibility.js'
import { validateRequirementsPayload } from '../../../services/opportunity-analyzer/sectionPayloads.js'
import './profileCompatibility.css'
const labels = { matched: 'Matched', partial_match: 'Partial match', not_matched: 'Not matched', unknown: 'Unknown', not_assessed: 'Not assessed' }
const dimensions = { technical: 'Technical skills', soft: 'Soft skills', education: 'Education', experience: 'Experience', language: 'Languages', certification: 'Certifications', other: 'Other qualifications' }
const sourceLabels = { profile: 'My Profile', skills: 'My Skills', cv: 'My CV', goals: 'Career Goals' }
function Score({ summary, label }) {
  return <div className="compat-score"><strong>{label}: {summary.score === null ? 'Insufficient information' : `${summary.score}%`}</strong>
    {summary.score !== null && <progress aria-label={`${label} score`} max={100} value={summary.score} />}
    <span>Weighted coverage: {summary.coverage}% · {summary.assessedCount} of {summary.totalCount} assessed</span>
    <progress aria-label={`${label} coverage`} max={100} value={summary.coverage} />
  </div>
}
export default function ProfileCompatibility({ section, requirements, requestedSources = [], trustedSources = {}, trustedEvidence = [] }) {
  const [filter, setFilter] = useState('all')
  const [importance, setImportance] = useState('all')
  const id = useId()
  const hasData = ['available', 'partial'].includes(section?.status)
  const items = requirements?.data?.items ?? []
  const sources = getCompatibilitySources(requestedSources, trustedSources)
  const available = new Set(sources.filter(source => source.available).map(source => source.id))
  const authorizedEvidence = trustedEvidence.filter(entry => available.has(entry.sourceId))
  const supported = !hasData || (validateRequirementsPayload(requirements?.data, requirements?.evidence ?? []) && validateCompatibilityPayload(section.data, items, section.evidence, authorizedEvidence) && section.evidence.every(entry => entry.type !== 'authorized_profile' || authorizedEvidence.some(trusted => trusted.sourceId === entry.sourceId && trusted.text === entry.text && trusted.certainty === entry.certainty && trusted.authorized === true && trusted.available === true && trusted.revoked !== true)))
  const safeSection = supported ? { ...section, evidence: (section?.evidence ?? []).filter(entry => entry.type !== 'authorized_profile' || authorizedEvidence.some(trusted => trusted.sourceId === entry.sourceId && trusted.text === entry.text && trusted.certainty === entry.certainty && trusted.authorized === true && trusted.available === true && trusted.revoked !== true)) } : section
  const data = hasData && supported ? section.data : null
  const rows = data ? items.filter(item => compatibilityDimension(item.category)).map(item => ({ item, comparison: data.comparisons.find(row => row.requirementId === item.id) ?? { status: 'not_assessed', explanation: 'No comparison supplied.', profileEvidenceRefs: [] } })) : []
  const visible = rows.filter(({item, comparison}) => (filter === 'all' || comparison.status === filter) && (importance === 'all' || item.importance === importance))
  return <AnalysisSection title="Profile Compatibility" section={safeSection} supported={supported}>
    {data && <>
      <Score summary={data.summary} label="Overall compatibility" />
      <details><summary>How compatibility is calculated</summary><p>Required requirements have weight 3; preferred and unspecified have weight 1. Matched earns full credit, partial match half, and confirmed mismatch zero. Unknown and unassessed requirements reduce coverage, not the match score. Scores require 70% weighted coverage and at least two assessed requirements when two or more exist.</p></details>
      <div className="opportunity-analysis-block"><h3>Compatibility breakdown</h3><div className="compat-grid">{Object.entries(data.summary.dimensions).map(([key, summary]) => <Score key={key} label={dimensions[key]} summary={summary} />)}</div></div>
      <div className="opportunity-analysis-block"><h3>Requirement comparison</h3><div className="compat-grid"><label htmlFor={`${id}-status`}>Match status<select id={`${id}-status`} value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All statuses</option>{MATCH_STATUSES.map(status => <option key={status} value={status}>{labels[status]}</option>)}</select></label><label htmlFor={`${id}-importance`}>Importance<select id={`${id}-importance`} value={importance} onChange={e => setImportance(e.target.value)}><option value="all">All importance levels</option>{['required','preferred','unspecified'].map(value => <option key={value}>{value}</option>)}</select></label></div>
      <p role="status">{visible.length} of {rows.length} requirements</p>
      {visible.map(({item, comparison}) => <article className="compat-score" key={item.id}><strong>{item.description}</strong><span>{item.importance} · {labels[comparison.status]}</span><p>{comparison.explanation}</p><details><summary>Comparison evidence</summary>{(item.evidenceRefs ?? []).map(ref => <p key={ref}>Opportunity: {requirements.evidence[ref]?.text}</p>)}{comparison.profileEvidenceRefs.map(ref => <p key={ref}>Profile: {section.evidence[ref].text} ({section.evidence[ref].certainty})</p>)}{!comparison.profileEvidenceRefs.length && <p>No profile evidence supplied.</p>}</details></article>)}
      </div>
    </>}
    <div className="opportunity-analysis-block"><h3>Profile sources</h3><ul>{sources.map(source => <li key={source.id}>{sourceLabels[source.id]} — {source.status.replaceAll('_', ' ')}</li>)}</ul></div>
    <p>Compatibility reflects available evidence, not a probability of selection or a guarantee of eligibility.</p>
  </AnalysisSection>
}
