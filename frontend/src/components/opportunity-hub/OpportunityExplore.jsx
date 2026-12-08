import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, Award, BookOpen, BriefcaseBusiness,
  CalendarDays, Code, FlaskConical, GraduationCap, HeartHandshake,
  Plane, Search, SearchX, Snowflake, Sun, Trophy, X
} from 'lucide-react'
import magnifier from '../../assets/opportunity-hub/opportunity-magnifier.png'
import {
  buildExploreCriteriaUrl, EXPLORE_CATEGORY_DISCOVERY, EXPLORE_FILTERS,
  normalizeExploreFilters, parseExploreCriteria, updateExploreFilter, validateExploreQuery
} from '../../services/opportunityExploreCriteria'
import OpportunityExploreFilters from './OpportunityExploreFilters'
import { parseSearchAdaptation } from '../../services/opportunitySearchLocale'
import { updateNavigationSession } from '../../services/opportunityNavigationSession'
import OpportunityPlatformDirectory from './OpportunityPlatformDirectory'
import OpportunitySearchLibrary from './OpportunitySearchLibrary'
import {
  addRecentSearch, cleanSearchCriteria, readSearchData, withSearchDefaults, writeSearchData
} from '../../services/opportunitySearchStorage'
import OpportunityHubLayout from './OpportunityHubLayout'
import '../../styles/opportunity-explore.css'

const title = 'Explore Opportunities'
const categoryIcons = {
  jobs: BriefcaseBusiness,
  internships: GraduationCap,
  scholarships: Award,
  'academic-programs': BookOpen,
  'summer-schools': Sun,
  'winter-schools': Snowflake,
  volunteering: HeartHandshake,
  'events-conferences': CalendarDays,
  competitions: Trophy,
  research: FlaskConical,
  'exchange-programs': Plane,
  hackathons: Code
}
const categories = Object.entries(EXPLORE_CATEGORY_DISCOVERY)
const legacyCategories = [
  ['summer-winter-schools', 'Summer & Winter Schools'],
  ['competitions-hackathons', 'Competitions & Hackathons']
]
const locationLabels = { country: 'Country', city: 'City', location: 'Location' }

function browserStorage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function criteriaUrl(query, category, filters, adaptation) {
  const [path, search] = buildExploreCriteriaUrl(query, category, filters).split('?')
  const params = new URLSearchParams(search)
  if (adaptation.searchLanguage && adaptation.searchLanguage !== 'original') params.set('searchLanguage', adaptation.searchLanguage)
  if (adaptation.localizedTerms) params.set('localizedTerms', adaptation.localizedTerms)
  return `${path}?${params.size ? params : 'defaults=off'}`
}

function ExploreSearch({ params, data, available, storageIssue, updateData, pendingFocusRef, prepared, onPrepare, navigationSessions, onProgress }) {
  const navigate = useNavigate()
  const { query, categoryId, filters, error } = parseExploreCriteria(params)
  const adaptation = parseSearchAdaptation(params)
  const selectedPlatforms = data.platforms ?? data.preferences.platforms
  const current = error ? null : { query, categoryId, filters, platforms: selectedPlatforms, ...adaptation }
  const searchInput = useRef(null)
  const [searchText, setSearchText] = useState(query)
  const [searchError, setSearchError] = useState('')
  const [draftCategory, setDraftCategory] = useState(categoryId)
  const [draftFilters, setDraftFilters] = useState(filters)
  useLayoutEffect(() => {
    const focus = pendingFocusRef.current
    if (focus?.url === window.location.pathname + window.location.search) {
      pendingFocusRef.current = null
      document.querySelector(focus.selector)?.focus()
    }
  }, [pendingFocusRef])

  const discovery = EXPLORE_CATEGORY_DISCOVERY[categoryId]
  const categoryOptions = [
    ...categories.map(([id, { name }]) => [id, name]),
    ...legacyCategories.filter(([id]) => id === categoryId)
  ]
  const chips = Object.entries(filters).map(([key, value]) => [
    key,
    key === 'worldwide' ? 'Worldwide' : `${locationLabels[key] ?? EXPLORE_FILTERS[key].label}: ${value}`
  ])

  if (categoryId) {
    chips.unshift(['category', categoryOptions.find(([id]) => id === categoryId)[1]])
  }

  function updateCategory(nextCategory) {
    setDraftCategory(nextCategory)
    setDraftFilters(current => normalizeExploreFilters(nextCategory, current))
  }

  function updateFilter(key, value) {
    setDraftFilters(current => updateExploreFilter(current, key, value))
  }

  function rememberLinkFocus(event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const link = event.currentTarget
    pendingFocusRef.current = {
      url: link.pathname + link.search,
      selector: '.opportunity-explore [aria-current="true"]'
    }
  }

  function adaptedUrl(nextQuery, nextCategory, nextFilters) {
    return criteriaUrl(nextQuery, nextCategory, nextFilters, nextCategory === categoryId
      ? adaptation : { searchLanguage: adaptation.searchLanguage })
  }

  function goTo(nextQuery, nextCategory, nextFilters, selector) {
    navigateTo(adaptedUrl(nextQuery, nextCategory, nextFilters), selector)
  }

  function navigateTo(url, selector) {
    if (url !== window.location.pathname + window.location.search) {
      pendingFocusRef.current = selector ? { url, selector } : null
      navigate(url)
    }
  }

  function submitSearch(event) {
    event.preventDefault()
    const validation = validateExploreQuery(searchText)

    if (!validation.isValid) {
      setSearchError(validation.error)
      return
    }

    setSearchText(validation.value)
    setSearchError('')
    const criteria = cleanSearchCriteria({
      query: validation.value, categoryId: draftCategory, filters: draftFilters, platforms: selectedPlatforms,
      searchLanguage: adaptation.searchLanguage, localizedTerms: draftCategory === categoryId ? adaptation.localizedTerms : ''
    })
    const next = addRecentSearch(data, criteria, crypto.randomUUID(), Date.now())
    if (next !== data) updateData(next)
    goTo(criteria.query, criteria.categoryId, criteria.filters, '#explore-search')
  }

  function applyFilters(event) {
    event.preventDefault()
    const selector = event.currentTarget.closest('dialog')
      ? '.opportunity-explore-open-filters'
      : '.opportunity-explore-desktop-filters .opportunity-explore-apply'
    goTo(error ? '' : query, draftCategory, draftFilters, selector)
    return true
  }

  function suggestKeyword(keyword) {
    setSearchText(keyword)
    setSearchError('')
    searchInput.current.focus()
  }

  function togglePreference(key, value, index) {
    goTo(error ? '' : query, categoryId, {
      ...filters,
      [key]: filters[key] === value ? '' : value
    }, `[data-quick-filter="${index}"]`)
  }

  function removeFilter(key) {
    const next = { ...filters }
    delete next[key]
    goTo(error ? '' : query, key === 'category' ? '' : categoryId, next)
  }

  function restoreSearch(criteria) {
    updateData({ ...data, platforms: criteria.platforms })
    const url = criteriaUrl(criteria.query, criteria.categoryId, criteria.filters, criteria)
    if (url === window.location.pathname + window.location.search) {
      setSearchText(criteria.query)
      setSearchError('')
      setDraftCategory(criteria.categoryId)
      setDraftFilters(criteria.filters)
    }
    navigateTo(url, '#explore-search')
  }

  return (
    <OpportunityHubLayout title={title}>
      <div className="opportunity-hub opportunity-explore">
        <Link className="opportunity-hub-destination-back" to="/job-finder">
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Job and Internship Hub
        </Link>

        <section className="opportunity-hub-hero opportunity-explore-hero" aria-labelledby="explore-title">
          <div className="opportunity-hub-hero-copy">
            <h1 id="explore-title">{title}</h1>
            <p className="opportunity-hub-intro">Discover opportunities that match your ambitions.</p>
            <form className="opportunity-hub-search" onSubmit={submitSearch}>
              <Search size={21} aria-hidden="true" />
              <label className="opportunity-hub-visually-hidden" htmlFor="explore-search">
                Search opportunities
              </label>
              <input
                id="explore-search"
                ref={searchInput}
                type="text"
                name="q"
                value={searchText}
                placeholder="Titles, skills, or keywords"
                aria-invalid={Boolean(searchError)}
                aria-describedby={searchError ? 'explore-search-error' : undefined}
                onChange={event => {
                  setSearchText(event.target.value)
                  setSearchError('')
                }}
              />
              {searchText && (
                <button
                  className="opportunity-explore-clear-search"
                  type="button"
                  aria-label="Clear search input"
                  onClick={event => {
                    setSearchText('')
                    setSearchError('')
                    event.currentTarget.form.elements.q.focus()
                  }}
                >
                  <X size={17} aria-hidden="true" />
                </button>
              )}
              <button type="submit">Search <ArrowRight size={17} aria-hidden="true" /></button>
            </form>
            {(searchError || error) && (
              <p id="explore-search-error" className="opportunity-hub-search-error" role="alert">
                {searchError || error}
              </p>
            )}
          </div>
          <img className="opportunity-hub-magnifier" src={magnifier} alt="" />
        </section>

        <p>Found an opportunity on an external platform? <Link to="/job-finder/analyzer">Open Opportunity Analyzer</Link> to enter its details manually.</p>

        <OpportunityExploreFilters
          categories={categoryOptions}
          categoryId={draftCategory}
          filters={draftFilters}
          chips={chips}
          onCategoryChange={updateCategory}
          onFilterChange={updateFilter}
          onApply={applyFilters}
          onRemove={removeFilter}
          onClear={() => goTo(error ? '' : query, '', {})}
        />

        <OpportunitySearchLibrary
          data={data}
          update={updateData}
          available={available}
          storageIssue={storageIssue}
          current={current}
          categories={[...categories.map(([id, { name }]) => [id, name]), ...legacyCategories]}
          onRestore={restoreSearch}
        />

        <section aria-labelledby="explore-categories">
          <div className="opportunity-explore-category-heading">
            <h2 id="explore-categories">Browse by Category</h2>
            <Link
              className="opportunity-explore-all-categories"
              to={adaptedUrl(error ? '' : query, '', filters)}
              onClick={rememberLinkFocus}
              aria-current={!categoryId ? 'true' : undefined}
            >
              All Opportunities
            </Link>
          </div>
          <div className="opportunity-hub-category-grid opportunity-explore-grid">
            {categories.map(([id, { name, description }]) => {
              const Icon = categoryIcons[id]

              return (
                <Link
                  key={id}
                  className="opportunity-hub-category"
                  to={adaptedUrl(error ? '' : query, id, filters)}
                  onClick={rememberLinkFocus}
                  aria-current={id === categoryId ? 'true' : undefined}
                >
                  <span className="opportunity-hub-category-icon"><Icon size={19} aria-hidden="true" /></span>
                  <span className="opportunity-explore-category-copy">
                    <span>{name}</span>
                    <span className="opportunity-explore-category-description">{description}</span>
                  </span>
                  <ArrowRight className="opportunity-hub-category-arrow" size={16} aria-hidden="true" />
                </Link>
              )
            })}
          </div>
          {discovery && (
            <section className="opportunity-explore-discovery" aria-labelledby="explore-discovery-title">
              <h3 id="explore-discovery-title">Explore {discovery.name}</h3>
              <div className="opportunity-explore-discovery-groups">
                <div>
                  <h4>Suggested keywords</h4>
                  <div className="opportunity-explore-discovery-actions">
                    {discovery.keywords.map(keyword => (
                      <button key={keyword} type="button" onClick={() => suggestKeyword(keyword)}>{keyword}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <h4>Quick filters</h4>
                  <div className="opportunity-explore-discovery-actions">
                    {discovery.preferences.map(([key, value], index) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={filters[key] === value}
                        data-quick-filter={index}
                        onClick={() => togglePreference(key, value, index)}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}
        </section>

        <OpportunityPlatformDirectory
          categoryId={categoryId}
          query={error ? '' : query}
          filters={filters}
          selected={selectedPlatforms}
          criteriaValid={!error}
          categoryName={categoryOptions.find(([id]) => id === categoryId)?.[1]}
          prepared={prepared}
          onPrepare={onPrepare}
          navigationSessions={navigationSessions}
          onProgress={onProgress}
          onRestore={data.saved.length ? () => {
            const panel = document.getElementById('opportunity-saved-search-name')?.closest('details')
            if (panel) {
              panel.open = true
              panel.querySelector('li button')?.focus()
            }
          } : undefined}
          onSave={() => {
            const input = document.getElementById('opportunity-saved-search-name')
            input.closest('details').open = true
            input.focus()
          }}
          preferred={data.preferences.platforms}
          adaptation={adaptation}
          onAdapt={next => navigateTo(criteriaUrl(error ? '' : query, categoryId, filters, next), '#explore-search-language')}
          onSelect={platforms => updateData({ ...data, platforms })}
          onUsePreferences={data.platforms !== null && data.preferences.platforms.length
            ? () => updateData({ ...data, platforms: null })
            : undefined}
        />

        <div className="opportunity-explore-empty" role="status">
          <span className="opportunity-hub-category-icon"><SearchX size={20} aria-hidden="true" /></span>
          <div>
            <h2>{discovery ? `No listings here yet · ${discovery.name}` : 'No listings here yet'}</h2>
            <p>{discovery?.empty ?? 'Open a search platform above to look for current opportunities.'}</p>
          </div>
        </div>
      </div>
    </OpportunityHubLayout>
  )
}

function ExploreWorkspace({ params, userId }) {
  const [{ data, available, issue: storageIssue }, setWorkspace] = useState(() => readSearchData(browserStorage(), userId))
  const [initialPreferences] = useState(data.preferences)
  const pendingFocusRef = useRef(null)
  const [prepared, setPrepared] = useState(null)
  const [privateNavigation, setPrivateNavigation] = useState([])
  const effective = withSearchDefaults(params, initialPreferences)

  function updateData(next) {
    if (next.recording !== data.recording) setPrivateNavigation([])
    const writable = storageIssue?.code !== 'storage-version' && writeSearchData(browserStorage(), userId, next)
    setWorkspace({ data: next, available: writable, issue: storageIssue })
  }

  function updateProgress(signature, status) {
    if (!data.recording) {
      setPrivateNavigation(previous => updateNavigationSession(previous, signature, status))
      return
    }
    updateData({ ...data, navigation: updateNavigationSession(data.navigation ?? [], signature, status) })
  }

  return (
    <ExploreSearch
      key={JSON.stringify([params.toString(), effective.toString()])}
      params={effective}
      data={data}
      available={available}
      storageIssue={storageIssue}
      updateData={updateData}
      pendingFocusRef={pendingFocusRef}
      prepared={prepared}
      onPrepare={setPrepared}
      navigationSessions={data.recording ? data.navigation ?? [] : privateNavigation}
      onProgress={updateProgress}
    />
  )
}

function OpportunityExplore({ params, userId }) {
  return <ExploreWorkspace key={userId || ''} params={params} userId={userId} />
}

export default OpportunityExplore
