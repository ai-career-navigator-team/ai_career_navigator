import { useReducer, useState } from 'react'
import {
  ArrowUpRight, Award, BriefcaseBusiness, CalendarDays, Code,
  FlaskConical, GraduationCap, HeartHandshake, Search
} from 'lucide-react'
import { EXPLORE_CATEGORY_DISCOVERY } from '../../services/opportunityExploreCriteria'
import {
  findOpportunityPlatforms, OPPORTUNITY_PLATFORMS, PLATFORM_REGIONS
} from '../../services/opportunityPlatforms'

import {
  createExternalSearchPlan, getPlatformRecommendationContext, mergePlatformSelections, safePlanPlatformSearch, validatePlatformDestination
} from '../../services/opportunityExternalSearch'
import { searchIssue } from '../../services/opportunitySearchErrors'
import { platformNavigationStatus } from '../../services/opportunityNavigationSession'
import OpportunityPreparedSearches from './OpportunityPreparedSearches'
import OpportunitySearchLanguage from './OpportunitySearchLanguage'
import OpportunitySearchPreview from './OpportunitySearchPreview'
import '../../styles/opportunity-platforms.css'

const batchSize = 6
const categoryOptions = Object.entries(EXPLORE_CATEGORY_DISCOVERY)
const registry = new Map(OPPORTUNITY_PLATFORMS.map(platform => [platform.id, platform]))
const icons = {
  award: Award,
  briefcase: BriefcaseBusiness,
  calendar: CalendarDays,
  code: Code,
  education: GraduationCap,
  heart: HeartHandshake,
  research: FlaskConical,
  search: Search
}

function PlatformCard({ platform, selected, onToggle, execution, prepared = false, navigation, onOpen, onReview, onRetry, onAlternatives }) {
  const [linkIssue, setLinkIssue] = useState(null)
  const issueCode = execution?.issue?.code
  const retryable = ['adapter-failed', 'invalid-destination'].includes(issueCode)
  const Icon = icons[platform.icon]
  const searchLabel = execution?.method === 'keyword-search' ? 'Keyword search'
    : execution?.method === 'structured-search' ? 'Platform search' : ''
  const categories = platform.categories.length === categoryOptions.length
    ? 'All opportunity categories'
    : platform.categories.map(id => EXPLORE_CATEGORY_DISCOVERY[id].name).join(' · ')

  return (
    <li className="opportunity-platform-card" data-platform={prepared ? undefined : platform.id}>
      <div className="opportunity-platform-card-heading">
        <span className="opportunity-hub-category-icon"><Icon size={19} aria-hidden="true" /></span>
        <h3>{platform.name}</h3>
      </div>
      {prepared ? (
        <p>{searchLabel || (execution.destination ? 'Official website' : 'Unavailable')}
          {execution.destination && ` · ${new URL(execution.destination).hostname}`}
        </p>
      ) : <p>{platform.description}</p>}
      <p className="opportunity-platform-categories">{categories}</p>
      <p className="opportunity-platform-market">
        {platform.regions.map(region => PLATFORM_REGIONS[region]).join(' · ')} / {platform.languages.join(', ')}
      </p>
      {prepared && (
        <p className="opportunity-navigation-state">
          {navigation.reviewed ? 'Reviewed' : navigation.openedAt ? 'Opened' : 'Not opened'}
          {navigation.openedAt && <>
            {' · Last opening '}<time dateTime={new Date(navigation.openedAt).toISOString()}>{new Date(navigation.openedAt).toLocaleString()}</time>
          </>}
        </p>
      )}
      <div className="opportunity-platform-card-actions">
        <button type="button" aria-pressed={prepared ? undefined : selected} aria-label={`${prepared ? 'Remove' : 'Select'} ${platform.name}`} onClick={onToggle}>
          {prepared ? 'Remove' : selected ? 'Selected' : 'Select'}
        </button>
        {prepared && (
          <button type="button" aria-pressed={navigation.reviewed} onClick={onReview}>
            {navigation.reviewed ? 'Unmark reviewed' : 'Mark as reviewed'}
          </button>
        )}
        {!prepared && execution?.destination && (
          <a
            href={execution.destination}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${searchLabel ? 'Search on' : 'Open official site for'} ${platform.name} (opens in a new tab)`}
            aria-description={execution.explanations.join(' ')}
            onClick={event => {
              if (event.currentTarget.href !== validatePlatformDestination(platform.id, execution.method, execution.destination)) {
                event.preventDefault()
                setLinkIssue(searchIssue('invalid-destination'))
              }
            }}
          >
            {searchLabel || 'Official site'} <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        )}
      </div>
      {linkIssue && <p role="status">{linkIssue.message}</p>}
      {prepared && (retryable || issueCode === 'unsupported-region') && (
        <div className="opportunity-prepared-recovery">
          <p role="status">{execution.issue.message}</p>
          {retryable && <button type="button" onClick={onRetry}>Retry this platform</button>}
          <button type="button" onClick={onAlternatives}>Choose alternative platforms</button>
          {!execution.destination && <p>Open a compatible provider and enter your search criteria there.</p>}
        </div>
      )}
      {execution?.destination && (
        <OpportunitySearchPreview
          key={execution.destination}
          platformName={platform.name}
          execution={execution}
          onOpen={prepared ? onOpen : undefined}
          opened={Boolean(navigation?.openedAt)}
        />
      )}
    </li>
  )
}

function OpportunityPlatformDirectory({ categoryId, query, filters, selected, preferred, adaptation, onAdapt, onSelect, onUsePreferences, categoryName, prepared, onPrepare, onSave, criteriaValid, navigationSessions, onProgress, onRestore }) {
  const [view, setView] = useState('recommended')
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [region, setRegion] = useState('')
  const [limit, setLimit] = useState(batchSize)
  const [, retryPreparation] = useReducer(value => value + 1, 0)
  const { plan, issue } = createExternalSearchPlan({ categoryId, query, filters, platforms: selected, ...adaptation }, { platforms: preferred })
  const request = plan?.request
  const recommended = view === 'recommended'
  const ranking = request ? getPlatformRecommendationContext(request, [...new Set([...selected, ...preferred])]) : {}
  const platforms = findOpportunityPlatforms({
    category: category || (recommended ? categoryId : ''),
    ...ranking,
    region,
    name,
    recommended
  })

  const selectedExecutions = new Map(plan?.executions.map(execution => [execution.platformId, execution]))
  const visible = platforms.slice(0, limit).map(platform => ({
    platform,
    execution: selectedExecutions.get(platform.id) ?? (request && safePlanPlatformSearch(request, platform.id))
  }))
  const compatible = visible.filter(({ platform, execution }) => execution?.destination && plan.recommendedPlatforms.includes(platform.id))
    .map(({ platform }) => platform.id)
  const recommendedIds = (plan?.recommendedPlatforms ?? []).slice(0, batchSize)
  const allVisibleSelected = compatible.every(id => selected.includes(id))
  const allRecommendedSelected = recommendedIds.every(id => selected.includes(id))

  function toggle(id) {
    onSelect(selected.includes(id) ? selected.filter(item => item !== id) : [...selected, id])
  }

  function changeView(next) {
    setView(next)
    setCategory('')
    setRegion('')
    setLimit(batchSize)
  }

  return (
    <section className="opportunity-platform-directory" aria-labelledby="explore-platforms">
      <h2 id="explore-platforms">Search Platforms</h2>
      <div className="opportunity-platform-controls">
        <div className="opportunity-platform-toolbar">
          <div className="opportunity-platform-views" role="group" aria-label="Platform view">
            <button type="button" aria-pressed={recommended} onClick={() => changeView('recommended')}>Recommended Platforms</button>
            <button type="button" aria-pressed={!recommended} onClick={() => changeView('all')}>All Platforms</button>
          </div>
          <div className="opportunity-platform-selection">
            <span role="status">{selected.length} selected</span>
            {onUsePreferences && <button type="button" onClick={onUsePreferences}>Use preferred platforms</button>}
            <button type="button" disabled={!selected.length} onClick={() => onSelect([])}>Clear selections</button>
          </div>
        </div>
        <div className="opportunity-prepared-actions" role="group" aria-label="Bulk platform selection">
          <button type="button" disabled={allVisibleSelected} onClick={() => onSelect(mergePlatformSelections(selected, compatible))}>
            Select all visible compatible platforms
          </button>
          <button type="button" disabled={allRecommendedSelected} onClick={() => onSelect(mergePlatformSelections(selected, recommendedIds))}>
            Select recommended platforms
          </button>
        </div>
        <OpportunitySearchLanguage categoryId={categoryId} adaptation={adaptation} onApply={onAdapt} />
        <div className="opportunity-platform-fields">
          <label>
            Platform name
            <input
              id="opportunity-platform-name"
              type="search"
              value={name}
              placeholder="Search platforms"
              onChange={event => { setName(event.target.value); setLimit(batchSize) }}
            />
          </label>
          <label>
            Platform category
            <select value={category} onChange={event => { setCategory(event.target.value); setLimit(batchSize) }}>
              <option value="">{recommended && categoryId ? 'Use Explore category' : 'All categories'}</option>
              {categoryOptions.map(([id, { name: label }]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label>
            Platform region
            <select value={region} onChange={event => { setRegion(event.target.value); setLimit(batchSize) }}>
              <option value="">All regions</option>
              {Object.entries(PLATFORM_REGIONS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        </div>
        <p>Official site links open the provider. Open a search preview to see which criteria will be sent.</p>
      </div>
      <OpportunityPreparedSearches
        plan={criteriaValid ? plan : null}
        prepared={prepared}
        onPrepare={onPrepare}
        onSave={onSave}
        categoryName={categoryName}
        navigationSessions={navigationSessions}
        onProgress={onProgress}
        preparationIssue={!criteriaValid ? searchIssue('invalid-criteria') : issue}
        onRetry={retryPreparation}
        onRestore={onRestore}
        onAlternatives={() => {
          changeView('recommended')
          setName('')
          document.getElementById('opportunity-platform-name')?.focus()
        }}
      >
        {(executions, navigation) => (
          <ul className="opportunity-platform-grid" aria-label="Prepared platform searches">
            {executions.map(execution => (
              <PlatformCard
                key={execution.platformId}
                platform={registry.get(execution.platformId)}
                execution={execution}
                selected
                prepared
                navigation={platformNavigationStatus(navigation.status, execution.platformId)}
                onOpen={fallback => navigation.onOpen(execution, fallback)}
                onReview={() => navigation.onReview(execution.platformId)}
                onRetry={() => navigation.onRetry(execution.platformId)}
                onAlternatives={navigation.onAlternatives}
                onToggle={() => {
                  toggle(execution.platformId)
                  document.getElementById('opportunity-prepare-searches').focus()
                }}
              />
            ))}
          </ul>
        )}
      </OpportunityPreparedSearches>
      {platforms.length ? (
        <>
          <ul className="opportunity-platform-grid" aria-label="Search platforms">
            {visible.map(({ platform, execution }) => (
              <PlatformCard
                key={platform.id}
                platform={platform}
                selected={selected.includes(platform.id)}
                execution={execution}
                onToggle={() => toggle(platform.id)}
              />
            ))}
          </ul>
          {platforms.length > limit && (
            <button className="opportunity-platform-more" type="button" onClick={() => setLimit(limit + batchSize)}>
              Show more platforms ({Math.min(limit, platforms.length)} of {platforms.length})
            </button>
          )}
        </>
      ) : <p className="opportunity-platform-empty" role="status">No platforms match these filters.</p>}
    </section>
  )
}

export default OpportunityPlatformDirectory
