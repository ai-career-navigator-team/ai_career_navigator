import { SECTION_STATUS as S } from '../../../services/opportunity-analyzer/models.js'
import { validateOverviewPayload } from '../../../services/opportunity-analyzer/sectionPayloads.js'
import {
  getSectionCategoryLabel, getSectionRelevance, OVERVIEW_FIELDS
} from '../../../services/opportunity-analyzer/sectionRelevance.js'
import AnalysisSection, { ClaimProvenance } from './AnalysisSection'

const numericFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 20 })
const periodLabels = {
  hour: 'per hour', day: 'per day', week: 'per week', month: 'per month', year: 'per year', one_time: 'one-time'
}
const detailLabels = { label: 'Platform', method: 'Method', instructions: 'Instructions', url: 'URL' }

function formatClaim(value) {
  if (Array.isArray(value)) return value.join(', ')
  if (typeof value === 'string') return value
  if (value.min !== undefined || value.max !== undefined) {
    const min = value.min !== undefined ? numericFormat.format(value.min) : null
    const max = value.max !== undefined ? numericFormat.format(value.max) : null
    const range = min && max ? (min === max ? min : `${min}–${max}`) :
      min ? `From ${min}` : `Up to ${max}`
    return [range, value.currency ?? 'currency unspecified', periodLabels[value.period]].filter(Boolean).join(' · ')
  }
  return Object.entries(value).map(([key, detail]) => `${detailLabels[key]}: ${detail}`).join(' · ')
}

function OverviewField({ field, claims }) {
  const conflict = new Set(claims.map(({ value, wording }) => value === null ? wording : formatClaim(value))).size > 1

  return (
    <div className="opportunity-analysis-field">
      <dt>{OVERVIEW_FIELDS[field]}</dt>
      <dd>
        {claims.length === 0 ? <span className="opportunity-analysis-provenance">Unspecified</span> :
          <ul>
            {claims.map((claim, index) => (
              <li key={index}>
                <p>{claim.value === null ? claim.wording : formatClaim(claim.value)}</p>
                {claim.value !== null && claim.wording && <p className="opportunity-analysis-provenance">Source wording: {claim.wording}</p>}
                <ClaimProvenance claim={claim} />
              </li>
            ))}
          </ul>}
        {conflict && <p className="opportunity-analysis-conflict">Conflicting information</p>}
      </dd>
    </div>
  )
}

export default function OpportunityOverview({ section, category }) {
  const hasData = section && [S.AVAILABLE, S.PARTIAL].includes(section.status)
  const supported = !hasData || validateOverviewPayload(section.data, section.evidence ?? [], category)
  const fields = hasData && supported ? section.data.fields : {}
  const relevantFields = getSectionRelevance(category).fields
  const visibleFields = [...new Set([...relevantFields, ...Object.keys(fields).filter(field => fields[field].length)])]

  return (
    <AnalysisSection title="Opportunity Overview" section={section} supported={supported}>
      <p className="opportunity-analysis-category">{getSectionCategoryLabel(category)}</p>
      <dl className="opportunity-analysis-facts">
        {visibleFields.map(field => <OverviewField key={field} field={field} claims={fields[field] ?? []} />)}
      </dl>
    </AnalysisSection>
  )
}
