import { useId } from 'react'
import { SECTION_STATUS as S } from '../../../services/opportunity-analyzer/models.js'
import { CLAIM_PROVENANCE } from '../../../services/opportunity-analyzer/sectionPayloads.js'
import '../../../styles/opportunity-analysis-sections.css'

const statusLabels = {
  [S.NOT_REQUESTED]: 'Not requested',
  [S.PENDING]: 'Pending',
  [S.AVAILABLE]: 'Available',
  [S.PARTIAL]: 'Partial',
  [S.INSUFFICIENT_INFORMATION]: 'Insufficient information',
  [S.UNAVAILABLE]: 'Unavailable',
  [S.FAILED]: 'Failed'
}

const statusMessages = {
  [S.NOT_REQUESTED]: 'This section was not selected for analysis.',
  [S.PENDING]: 'Information for this section is pending.',
  [S.PARTIAL]: 'Some information is available. Review the missing information and evidence.',
  [S.INSUFFICIENT_INFORMATION]: 'The available source does not contain enough information for this section.',
  [S.UNAVAILABLE]: 'This section is unavailable for this analysis.',
  [S.FAILED]: 'This section could not be prepared.'
}

const evidenceLabels = {
  description: 'Opportunity description', user_metadata: 'User metadata',
  authorized_profile: 'Authorized profile', provider_finding: 'Provider finding', unknown: 'Unknown source'
}

export function ClaimProvenance({ claim }) {
  return (
    <span className="opportunity-analysis-provenance">
      {CLAIM_PROVENANCE[claim.provenance]}
      {claim.evidenceRefs.length > 0 && ` · Evidence ${claim.evidenceRefs.map(index => index + 1).join(', ')}`}
    </span>
  )
}

export default function AnalysisSection({ title, section, supported, children }) {
  const headingId = useId()
  const valid = supported && section != null && Object.hasOwn(statusLabels, section?.status) &&
    Array.isArray(section.evidence) && section.evidence.every(item =>
      Object.hasOwn(evidenceLabels, item?.type) && typeof item.certainty === 'string' && typeof item.text === 'string') &&
    (![S.AVAILABLE, S.PARTIAL].includes(section.status) || (section.data !== null && typeof section.data === 'object' && !Array.isArray(section.data) && (section.data.missingInformation === undefined || (Array.isArray(section.data.missingInformation) && section.data.missingInformation.every(item => typeof item === 'string'))))) &&
    [section.limitations, section.warnings].every(values =>
      Array.isArray(values) && values.every(value => typeof value === 'string'))
  const status = valid ? section.status : S.FAILED
  const showData = status === S.AVAILABLE || status === S.PARTIAL
  const missing = showData ? section.data.missingInformation : undefined

  return (
    <section className="opportunity-analyzer-card opportunity-analysis-section" aria-labelledby={headingId}>
      <header className="opportunity-analysis-heading">
        <h2 id={headingId}>{title}</h2>
        <span className="opportunity-analysis-status">{statusLabels[status] ?? 'Unavailable'}</span>
      </header>
      {!valid ? <p role="status">This section contains an unsupported or invalid payload.</p> :
        statusMessages[status] && <p>{statusMessages[status]}</p>}
      {showData && children}
      {missing?.length > 0 && (
        <div className="opportunity-analysis-block">
          <h3>Missing or unclear information</h3>
          <ul>{missing.map((item, index) => <li key={index}>{item}</li>)}</ul>
        </div>
      )}
      {valid && section?.evidence?.length > 0 && (
        <details className="opportunity-analyzer-details">
          <summary>Evidence details ({section.evidence.length})</summary>
          <ol>
            {section.evidence.map((item, index) => (
              <li key={index}>
                <strong>{evidenceLabels[item.type]} · {item.certainty}</strong>
                <p>{item.text}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
      {valid && section?.limitations?.length > 0 && (
        <div className="opportunity-analysis-block">
          <h3>Limitations</h3>
          <ul>{section.limitations.map((item, index) => <li key={index}>{item}</li>)}</ul>
        </div>
      )}
      {valid && section?.warnings?.length > 0 && (
        <div className="opportunity-analysis-block">
          <h3>Warnings</h3>
          <ul>{section.warnings.map((item, index) => <li key={index}>{item}</li>)}</ul>
        </div>
      )}
    </section>
  )
}
