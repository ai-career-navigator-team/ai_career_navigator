import { useState, useSyncExternalStore } from 'react'
import {
  countSearchExecutions, formatSearchPlanLinks, safePlanPlatformSearch, searchCriterionLabel, searchPlanSignature
} from '../../services/opportunityExternalSearch'
import { openValidatedPlatform } from '../../services/opportunityExternalNavigation'
import {
  filterNavigationExecutions, navigationCounts, orderedSearchExecutions, platformNavigationStatus
} from '../../services/opportunityNavigationSession'
import { SEARCH_LANGUAGES } from '../../services/opportunitySearchLocale'

import { searchIssue } from '../../services/opportunitySearchErrors'
import OpportunitySearchCopy from './OpportunitySearchCopy'

function subscribeConnectivity(update) {
  window.addEventListener('online', update)
  window.addEventListener('offline', update)
  return () => {
    window.removeEventListener('online', update)
    window.removeEventListener('offline', update)
  }
}

const browserOnline = () => navigator.onLine !== false

const navigationFilters = [
  ['all', 'All Platforms', 'No platforms are prepared.'],
  ['pending', 'Pending', 'No platforms are pending.'],
  ['opened', 'Opened', 'No platforms have been opened yet.'],
  ['reviewed', 'Reviewed', 'No platforms have been marked as reviewed.'],
  ['dynamic', 'Dynamic Searches', 'No dynamic searches are prepared.'],
  ['website', 'Official Website Fallbacks', 'No official website fallbacks are prepared.']
]

function OpportunityPreparedSearches({ plan, prepared, onPrepare, onSave, categoryName, navigationSessions, onProgress, preparationIssue, onRetry, onAlternatives, onRestore, children }) {
  const online = useSyncExternalStore(subscribeConnectivity, browserOnline, () => true)
  const [copyAttempt, setCopyAttempt] = useState(0)
  const [filter, setFilter] = useState('all')
  const [navigationMessage, setNavigationMessage] = useState('')
  const request = plan?.request
  const counts = countSearchExecutions(plan?.executions ?? [])
  const signature = request && searchPlanSignature(request)
  const current = signature && prepared && signature === searchPlanSignature(prepared.request)
  const status = current ? navigationSessions.find(session => session.signature === signature)?.status ?? {} : {}
  const executions = current ? orderedSearchExecutions(prepared) : []
  const progress = navigationCounts(executions, status)
  const visible = filterNavigationExecutions(executions, status, filter)
  const next = filterNavigationExecutions(executions, status, 'pending').find(item => item.destination)
  const location = request?.filters
  const filters = Object.entries(location ?? {}).filter(([key]) => !['country', 'city', 'location', 'worldwide'].includes(key))
  const canPrepare = Boolean(plan?.selectedPlatforms.length)

  function open(execution, fallback = false) {
    if (!current) return
    const action = fallback ? { platformId: execution.platformId, ...execution.fallback } : execution
    const { result, openedAt } = openValidatedPlatform(action, () => window.open('about:blank', '_blank'))
    if (result !== 'accepted') {
      setNavigationMessage(searchIssue(result === 'blocked' ? 'navigation-blocked' : 'invalid-destination').message)
      return
    }
    const prior = platformNavigationStatus(status, execution.platformId)
    onProgress(signature, { ...status, [execution.platformId]: { ...prior, openedAt } })
    setNavigationMessage('The browser accepted the opening. Check the provider in the new tab.')
  }

  function toggleReviewed(platformId) {
    if (!current) return
    const prior = platformNavigationStatus(status, platformId)
    const updated = { ...status, [platformId]: { ...prior, reviewed: !prior.reviewed } }
    if (!updated[platformId].openedAt && !updated[platformId].reviewed) delete updated[platformId]
    onProgress(signature, updated)
    setNavigationMessage(prior.reviewed ? 'Review mark removed.' : 'Platform marked as reviewed.')
  }

  function retryPlatform(platformId) {
    if (!current) return
    const updated = safePlanPlatformSearch(request, platformId)
    onPrepare({
      ...prepared,
      executions: prepared.executions.map(execution => execution.platformId === platformId ? updated : execution)
    })
    setNavigationMessage(updated.issue?.code === 'adapter-failed' || updated.issue?.code === 'invalid-destination'
      ? 'That search still needs a fallback. Other prepared searches were kept.'
      : 'Platform search refreshed. Navigation progress was kept.')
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
      {!online && <p role="status">{searchIssue('offline').message}</p>}
      {preparationIssue ? (
        <div className="opportunity-prepared-recovery">
          <p role="alert">{preparationIssue.message}</p>
          {preparationIssue.code === 'unexpected'
            ? <button type="button" onClick={onRetry}>Retry Search Preparation</button>
            : <a href="#explore-search">Change search criteria</a>}
          {onRestore && <button type="button" onClick={onRestore}>Restore saved search</button>}
        </div>
      ) : !canPrepare && <p>{searchIssue('empty-selection').message}</p>}
      {prepared && !current && <p role="status">{searchIssue('stale-plan').message}</p>}
      <div className="opportunity-prepared-actions">
        <button id="opportunity-prepare-searches" type="button" disabled={!canPrepare} onClick={() => {
          setCopyAttempt(previous => previous + 1)
          setNavigationMessage('')
          setFilter('all')
          onPrepare(plan)
        }}>
          {prepared && !current ? 'Regenerate Searches' : 'Prepare Searches'}
        </button>
        {current && (counts.dynamic || counts.website) > 0 && (
          <OpportunitySearchCopy key={copyAttempt} label="Copy all search links" success="Search links copied."
            getText={() => formatSearchPlanLinks(prepared)} />
        )}
        <button type="button" disabled={!canPrepare} onClick={onSave}>Save search configuration</button>
      </div>
      {current && (
        <>
          <div className="opportunity-navigation-progress">
            <p role="status">{progress.total} prepared · {progress.opened} opened · {progress.pending} pending · {progress.reviewed} reviewed</p>
            <label>
              Navigation progress · {progress.handled} of {progress.total} opened or reviewed
              <progress value={progress.handled} max={progress.total} />
            </label>
            <p>Progress records your opening actions and review marks. Check each provider for listings and application status.</p>
          </div>
          <div className="opportunity-prepared-actions opportunity-navigation-controls">
            <label>
              Filter prepared searches
              <select value={filter} onChange={event => setFilter(event.target.value)}>
                {navigationFilters.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <button type="button" disabled={!next} onClick={() => open(next)}>Open Next Platform</button>
            <button type="button" disabled={!progress.handled} onClick={() => {
              onProgress(signature, {})
              setNavigationMessage('Navigation progress reset.')
            }}>Reset Navigation Progress</button>
          </div>
          <p role="status">{navigationMessage}</p>
          {visible.length ? children(visible, {
            status, onOpen: open, onReview: toggleReviewed, onRetry: retryPlatform, onAlternatives
          }) : <p>{navigationFilters.find(([value]) => value === filter)?.[2]}</p>}
        </>
      )}
    </section>
  )
}

export default OpportunityPreparedSearches
