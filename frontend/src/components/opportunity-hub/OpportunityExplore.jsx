import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Award, BookOpen, BriefcaseBusiness,
  CalendarDays, Code, FlaskConical, Globe, GraduationCap, HeartHandshake,
  Plane, Search, SearchX, Snowflake, Sun, Trophy
} from 'lucide-react'
import magnifier from '../../assets/opportunity-hub/opportunity-magnifier.png'
import {
  buildOpportunityExploreUrl, parseOpportunityExploreParams, validateOpportunityQuery
} from '../../services/opportunityHubNavigation'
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
const workTypes = ['On-site', 'Hybrid', 'Remote']
const experienceLevels = ['Entry level', 'Mid level', 'Senior level']
const locationLimit = 100

function OpportunityExplore({ params }) {
  const navigate = useNavigate()
  const { query, category, error } = parseOpportunityExploreParams(params)
  const [searchError, setSearchError] = useState('')
  const location = (params.get('location') ?? '').trim().slice(0, locationLimit)
  const workType = workTypes.find(type => type === params.get('workType')) ?? ''
  const experience = experienceLevels.find(level => level === params.get('experience')) ?? ''
  const categoryId = category?.id ?? ''

  function exploreUrl(nextQuery, nextCategory, filters) {
    const url = new URL(buildOpportunityExploreUrl({
      query: nextQuery || undefined,
      category: nextCategory || undefined
    }), window.location.origin)

    for (const [name, value] of Object.entries(filters)) {
      if (value) url.searchParams.set(name, value)
    }

    return url.pathname + url.search
  }

  function submitSearch(event) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const nextQuery = values.get('q').trim()
    const validation = nextQuery ? validateOpportunityQuery(nextQuery) : null

    if (validation && !validation.isValid) {
      setSearchError(validation.error)
      return
    }

    setSearchError('')
    const nextUrl = exploreUrl(nextQuery, values.get('category'), {
      location: values.get('location').trim(),
      workType: values.get('workType'),
      experience: values.get('experience')
    })
    if (nextUrl !== window.location.pathname + window.location.search) navigate(nextUrl)
  }

  const searchTerms = categoryId === 'research'
    ? 'research opportunities and fellowships'
    : category?.terms ?? 'opportunities'
  const platformLinks = [
    ['Google Search', 'Search the web using your selected keywords and filters.',
      error ? buildOpportunitySearchUrl('opportunities') : buildOpportunitySearchUrl(
        searchTerms, [query, location, workType, experience].filter(Boolean).join(' ')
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

        <form onSubmit={submitSearch}>
          <section className="opportunity-hub-hero opportunity-explore-hero" aria-labelledby="explore-title">
            <div className="opportunity-hub-hero-copy">
              <h1 id="explore-title">{title}</h1>
              <p className="opportunity-hub-intro">Discover opportunities that match your ambitions.</p>
              <div className="opportunity-hub-search">
                <Search size={21} aria-hidden="true" />
                <label className="opportunity-hub-visually-hidden" htmlFor="explore-search">
                  Search opportunities
                </label>
                <input
                  id="explore-search"
                  type="search"
                  name="q"
                  defaultValue={query}
                  placeholder="Roles or keywords"
                  aria-invalid={Boolean(searchError)}
                  aria-describedby={searchError ? 'explore-search-error' : undefined}
                  onChange={() => setSearchError('')}
                />
                <button type="submit">Search <ArrowRight size={17} aria-hidden="true" /></button>
              </div>
              {(searchError || error) && (
                <p id="explore-search-error" className="opportunity-hub-search-error" role="alert">
                  {searchError || error}
                </p>
              )}
            </div>
            <img className="opportunity-hub-magnifier" src={magnifier} alt="" />
          </section>

          <fieldset className="opportunity-explore-filters" aria-label="Search filters">
            <label>
              Location
              <input name="location" placeholder="City or country" maxLength={locationLimit} defaultValue={location} />
            </label>
            <label>
              Category
              <select name="category" defaultValue={categoryId}>
                <option value="">All categories</option>
                {categories.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                {legacyCategories.filter(([id]) => id === categoryId).map(([id, name]) => (
                  <option key={id} value={id}>{name}</option>
                ))}
              </select>
            </label>
            <label>
              Work Type
              <select name="workType" defaultValue={workType}>
                <option value="">Any work type</option>
                {workTypes.map(type => <option key={type}>{type}</option>)}
              </select>
            </label>
            <label>
              Experience Level
              <select name="experience" defaultValue={experience}>
                <option value="">Any level</option>
                {experienceLevels.map(level => <option key={level}>{level}</option>)}
              </select>
            </label>
            <button type="submit">Apply filters</button>
          </fieldset>
        </form>

        <section aria-labelledby="explore-categories">
          <h2 id="explore-categories">Browse by Category</h2>
          <div className="opportunity-hub-category-grid opportunity-explore-grid">
            {categories.map(([id, name, Icon]) => (
              <Link
                key={id}
                className="opportunity-hub-category"
                to={exploreUrl(error ? '' : query, id, { location, workType, experience })}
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
