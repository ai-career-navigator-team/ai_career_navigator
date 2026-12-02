import { useState } from 'react'
import {
  countSearchExecutions, formatSearchPlanLinks, searchCriterionLabel, searchPlanSignature
} from '../../services/opportunityExternalSearch'
import { SEARCH_LANGUAGES } from '../../services/opportunitySearchLocale'

function OpportunityPreparedSearches({ plan, prepared, onPrepare, onSave, categoryName, children }) {
  const [copyMessage, setCopyMessage] = useState('')
  const request = plan?.request
  const counts = countSearchExecutions(plan?.executions ?? [])
  const current = request && prepared && searchPlanSignature(request) === searchPlanSignature(prepared.request)
  const location = request?.filters
  const filters = Object.entries(location ?? {}).filter(([key]) => !['country', 'city', 'location', 'worldwide'].includes(key))
  const canPrepare = Boolean(plan?.selectedPlatforms.length)

  async function copyLinks() {
    const list = formatSearchPlanLinks(prepared)
    if (!list) return
    try {
      await navigator.clipboard.writeText(list)
      setCopyMessage('Search links copied.')
    } catch {
      setCopyMessage('Could not copy the search links. Copy individual links from their previews.')
    }
  }

  return (
    <section className="opportunity-prepared-searches" aria-labelledby="opportunity-prepared-title">
      <h3 id="opportunity-prepared-title">Multi-platform search</h3>
      {request && (
        <dl className="opportunity-prepared-summary">
          <div><dt>Keywords</dt><dd>{request.query || 'Any'}</dd></div>
          <div><dt>Category</dt><dd>{categoryName || 'All Opportunities'}</dd></div>
          <div><dt>Country</dt><dd>{location.worldwide ? 'Worldwide' : location.country || 'Any'}</dd></div>
          <div><dt>City or location</dt><dd>{location.city || location.location || 'Any'}</dd></div>
          <div><dt>Search language</dt><dd>{SEARCH_LANGUAGES[request.searchLanguage ?? 'original']}</dd></div>
          <div><dt>Active filters</dt><dd>{filters.map(([key, value]) => `${searchCriterionLabel(key)}: ${value}`).join(' · ') || 'None'}</dd></div>
        </dl>
      )}
      <p role="status">
        {plan?.selectedPlatforms.length ?? 0} selected · {counts.dynamic} dynamic {counts.dynamic === 1 ? 'search' : 'searches'}
        {' · '}{counts.website} website {counts.website === 1 ? 'fallback' : 'fallbacks'}
        {counts.unavailable > 0 && ` · ${counts.unavailable} unavailable`}
      </p>
      {!canPrepare && <p>Select at least one platform to prepare searches.</p>}
      {prepared && !current && <p role="status">Search criteria or platform selections changed. Regenerate searches to open or copy the updated links.</p>}
      <div className="opportunity-prepared-actions">
        <button id="opportunity-prepare-searches" type="button" disabled={!canPrepare} onClick={() => {
          setCopyMessage('')
          onPrepare(plan)
        }}>
          {prepared && !current ? 'Regenerate Searches' : 'Prepare Searches'}
        </button>
        {current && (
          <button type="button" disabled={!counts.dynamic && !counts.website} onClick={copyLinks}>Copy all search links</button>
        )}
        <button type="button" disabled={!canPrepare} onClick={onSave}>Save search configuration</button>
      </div>
      {current && (
        <>
          <p role="status">{prepared.executions.length} prepared. Open each platform when ready.</p>
          <p role="status">{copyMessage}</p>
          {children(prepared.executions)}
        </>
      )}
    </section>
  )
}

export default OpportunityPreparedSearches
