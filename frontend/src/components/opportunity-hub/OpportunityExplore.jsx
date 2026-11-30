import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Award, BookOpen, BriefcaseBusiness,
  CalendarDays, Code, FlaskConical, Globe, GraduationCap, HeartHandshake,
  Plane, Search, SearchX, Snowflake, Sun, Trophy, X
} from 'lucide-react'
import magnifier from '../../assets/opportunity-hub/opportunity-magnifier.png'
import {
  buildExploreCriteriaUrl, EXPLORE_FILTERS, normalizeExploreFilters, parseExploreCriteria, validateExploreQuery
} from '../../services/opportunityExploreCriteria'
import OpportunityExploreFilters from './OpportunityExploreFilters'
import { buildOpportunitySearchUrl } from '../../services/opportunitySearchLinks'
import OpportunityHubLayout from './OpportunityHubLayout'
import '../../styles/opportunity-explore.css'

const title = 'Explore Opportunities'
const categories = [
  ['jobs', 'Jobs', BriefcaseBusiness],
  ['internships', 'Internships', GraduationCap],
  ['scholarships', 'Scholarships', Award],
  ['academic-programs', 'Academic Programs', BookOpen],
  ['summer-schools', 'Summer Schools', Sun],
  ['winter-schools', 'Winter Schools', Snowflake],
  ['volunteering', 'Volunteering', HeartHandshake],
  ['events-conferences', 'Events and Conferences', CalendarDays],
  ['competitions', 'Competitions', Trophy],
  ['research', 'Research and Fellowships', FlaskConical],
  ['exchange-programs', 'Exchange Programs', Plane],
  ['hackathons', 'Hackathons', Code]
]
const legacyCategories = [
  ['summer-winter-schools', 'Summer & Winter Schools'],
  ['competitions-hackathons', 'Competitions & Hackathons']
]
const locationLabels = { country: 'Country', city: 'City', location: 'Location' }

function OpportunityExplore({ params }) {
  const navigate = useNavigate()
  const { query, categoryId, categoryTerms, filters, error } = parseExploreCriteria(params)
  const [searchText, setSearchText] = useState(query)
  const [searchError, setSearchError] = useState('')
  const [draftCategory, setDraftCategory] = useState(categoryId)
  const [draftFilters, setDraftFilters] = useState(filters)
  const categoryOptions = [...categories, ...legacyCategories.filter(([id]) => id === categoryId)]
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
    setDraftFilters(current => {
      const next = { ...current, [key]: value }
      if (key === 'worldwide' && value) {
        delete next.country
        delete next.city
        delete next.location
      }
      if (key === 'country' || key === 'city') delete next.location
      return next
    })
  }

  function goTo(nextQuery, nextCategory, nextFilters) {
    const url = buildExploreCriteriaUrl(nextQuery, nextCategory, nextFilters)
    if (url !== window.location.pathname + window.location.search) navigate(url)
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
    goTo(validation.value, draftCategory, draftFilters)
  }

  function applyFilters(event) {
    event.preventDefault()
    goTo(error ? '' : query, draftCategory, draftFilters)
    return true
  }

  function removeFilter(key) {
    const next = { ...filters }
    delete next[key]
    goTo(error ? '' : query, key === 'category' ? '' : categoryId, next)
  }

  const searchTerms = categoryId === 'research'
    ? 'research opportunities and fellowships'
    : categoryTerms ?? 'opportunities'
  const platformLinks = [
    ['Google Search', 'Search the web using your keywords and category.',
      error ? buildOpportunitySearchUrl('opportunities') : buildOpportunitySearchUrl(
        searchTerms, query
      ), Search],
    ['LinkedIn Jobs', 'Browse job and internship listings on LinkedIn.',
      'https://www.linkedin.com/jobs/', BriefcaseBusiness],
    ['Indeed', 'Browse job and internship listings on Indeed.',
      'https://www.indeed.com/', Globe]
  ]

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

        <section aria-labelledby="explore-categories">
          <h2 id="explore-categories">Browse by Category</h2>
          <div className="opportunity-hub-category-grid opportunity-explore-grid">
            {categories.map(([id, name, Icon]) => (
              <Link
                key={id}
                className="opportunity-hub-category"
                to={buildExploreCriteriaUrl(error ? '' : query, id, filters)}
                aria-current={id === categoryId ? 'true' : undefined}
              >
                <span className="opportunity-hub-category-icon"><Icon size={19} aria-hidden="true" /></span>
                <span>{name}</span>
                <ArrowRight className="opportunity-hub-category-arrow" size={16} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>

        <section aria-labelledby="explore-platforms">
          <h2 id="explore-platforms">Search Platforms</h2>
          <div className="opportunity-explore-platforms">
            {platformLinks.map(([name, description, href, Icon]) => (
              <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={`${name} (opens in a new tab)`}>
                <span className="opportunity-hub-category-icon"><Icon size={19} aria-hidden="true" /></span>
                <div><h3>{name}</h3><p>{description}</p></div>
                <ArrowUpRight size={18} aria-hidden="true" />
              </a>
            ))}
          </div>
        </section>

        <div className="opportunity-explore-empty" role="status">
          <span className="opportunity-hub-category-icon"><SearchX size={20} aria-hidden="true" /></span>
          <div>
            <h2>No listings here yet</h2>
            <p>Explore displays your search criteria. Open a search platform above to look for current opportunities.</p>
          </div>
        </div>
      </div>
    </OpportunityHubLayout>
  )
}

export default OpportunityExplore
