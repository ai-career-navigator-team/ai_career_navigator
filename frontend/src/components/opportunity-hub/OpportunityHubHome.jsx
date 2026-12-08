import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Bookmark,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  FileText,
  FlaskConical,
  GraduationCap,
  HeartHandshake,
  Plane,
  Search,
  Sparkles,
  Sun,
  Trophy
} from 'lucide-react'
import opportunityMagnifier from '../../assets/opportunity-hub/opportunity-magnifier.png'
import {
  buildMyOpportunitiesUrl,
  buildOpportunityExploreUrl,
  MY_OPPORTUNITY_SECTIONS,
  OPPORTUNITY_CATEGORIES,
  validateOpportunityQuery
} from '../../services/opportunityHubNavigation'
import OpportunityHubLayout from './OpportunityHubLayout'

const modules = [
  {
    title: 'Explore Opportunities',
    description: 'Search roles, programs, and experiences from across the web.',
    icon: Search,
    to: '/job-finder/explore',
    action: 'Explore opportunities'
  },
  {
    title: 'Opportunity Analyzer',
    description: 'Review requirements and compare an opportunity with your goals.',
    icon: Sparkles,
    to: '/job-finder/analyzer',
    action: 'Open analyzer'
  },
  {
    title: 'Explore Organizations',
    description: 'Explore organizations, People & Contacts, recruiters, and an AI Networking Assistant.',
    icon: Building2,
    to: '/job-finder/organizations',
    action: 'Explore organizations'
  },
  {
    title: 'My Opportunities',
    description: 'Keep your saved opportunities and application activity together.',
    icon: Bookmark,
    to: '/job-finder/my-opportunities',
    action: 'View activity'
  }
]

const categoryIcons = {
  jobs: BriefcaseBusiness,
  internships: GraduationCap,
  scholarships: Award,
  'academic-programs': BookOpen,
  'summer-winter-schools': Sun,
  'events-conferences': CalendarDays,
  volunteering: HeartHandshake,
  'competitions-hackathons': Trophy,
  'exchange-programs': Plane,
  research: FlaskConical
}

const activityIcons = {
  saved: Bookmark,
  applied: FileText,
  interviews: CalendarDays,
  contacts: Building2,
  organizations: Building2,
  messages: FileText,
  analyses: Sparkles
}

function OpportunityHubHome() {
  const [searchTerm, setSearchTerm] = useState('')
  const [searchError, setSearchError] = useState('')
  const navigate = useNavigate()

  function handleSearchSubmit(event) {
    event.preventDefault()
    const validation = validateOpportunityQuery(searchTerm)

    if (!validation.isValid) {
      setSearchError(validation.error)
      return
    }

    setSearchError('')
    navigate(buildOpportunityExploreUrl({ query: validation.value }))
  }

  return (
    <OpportunityHubLayout>
      <div className="opportunity-hub">
        <section className="opportunity-hub-hero" aria-labelledby="opportunity-hub-title">
          <div className="opportunity-hub-hero-copy">
            <p className="opportunity-hub-eyebrow">
              <span aria-hidden="true" />
              Your next step starts here
            </p>
            <h1 id="opportunity-hub-title">Discover a World of Opportunities.</h1>
            <p className="opportunity-hub-intro">
              Find opportunities that fit your ambitions, explore new paths,
              and keep your next steps in one place.
            </p>

            <form className="opportunity-hub-search" noValidate onSubmit={handleSearchSubmit}>
              <Search size={21} aria-hidden="true" />
              <label className="opportunity-hub-visually-hidden" htmlFor="opportunity-search">
                Search opportunities
              </label>
              <input
                id="opportunity-search"
                type="search"
                value={searchTerm}
                aria-invalid={Boolean(searchError)}
                aria-describedby={searchError ? 'opportunity-search-error' : undefined}
                onChange={event => {
                  setSearchTerm(event.target.value)
                  setSearchError('')
                }}
                placeholder="Search roles, programs, or keywords"
                required
              />
              <button type="submit">
                Explore opportunities
                <ArrowUpRight size={17} aria-hidden="true" />
              </button>
            </form>
            {searchError && (
              <p className="opportunity-hub-search-error" id="opportunity-search-error" role="alert">
                {searchError}
              </p>
            )}
            <p className="opportunity-hub-search-note">
              Review your search before opening external results from the Explore page.
            </p>
          </div>

          <img
            className="opportunity-hub-magnifier"
            src={opportunityMagnifier}
            alt="AI Career mascot and opportunity icons beneath a magnifying glass."
          />
        </section>

        <section className="opportunity-hub-modules" aria-label="Job and Internship Hub modules">
          {modules.map(({ title, description, icon: Icon, to, action }) => (
            <Link className="opportunity-hub-module" to={to} key={title}>
              <div className="opportunity-hub-module-icon">
                <Icon size={21} strokeWidth={2} aria-hidden="true" />
              </div>
              <h2>{title}</h2>
              <p>{description}</p>
              <span className="opportunity-hub-module-link">
                {action}
                <ArrowRight size={16} aria-hidden="true" />
              </span>
            </Link>
          ))}
        </section>

        <section
          className="opportunity-hub-categories"
          id="browse-by-category"
          aria-labelledby="opportunity-hub-categories-title"
        >
          <div className="opportunity-hub-section-heading">
            <div>
              <p className="opportunity-hub-section-kicker">Find your direction</p>
              <h2 id="opportunity-hub-categories-title">Browse by Category</h2>
              <p>Choose a category to explore opportunities.</p>
            </div>
          </div>

          <div className="opportunity-hub-category-grid">
            {OPPORTUNITY_CATEGORIES.map(({ id, name }) => {
              const Icon = categoryIcons[id]

              return (
                <Link
                  className="opportunity-hub-category"
                  to={buildOpportunityExploreUrl({ category: id })}
                  key={id}
                >
                  <span className="opportunity-hub-category-icon">
                    <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
                  </span>
                  <span>{name}</span>
                  <ArrowUpRight size={16} className="opportunity-hub-category-arrow" aria-hidden="true" />
                </Link>
              )
            })}
          </div>
          <p className="opportunity-hub-disclaimer">
            External search providers may show different results. Always verify details with the opportunity provider.
          </p>
        </section>

        <section
          className="opportunity-hub-activity"
          id="my-activity"
          aria-labelledby="opportunity-hub-activity-title"
        >
          <div className="opportunity-hub-section-heading">
            <div>
              <p className="opportunity-hub-section-kicker">Your personal workspace</p>
              <h2 id="opportunity-hub-activity-title">My Activity</h2>
              <p>Your saved items and progress will appear here.</p>
            </div>
            <span className="opportunity-hub-activity-badge">Just for you</span>
          </div>

          <div className="opportunity-hub-activity-grid">
            {MY_OPPORTUNITY_SECTIONS.map(({ id, name, description, emptyMessage }) => {
              const Icon = activityIcons[id]

              return (
                <Link
                  className="opportunity-hub-activity-card"
                  to={buildMyOpportunitiesUrl(id)}
                  key={id}
                >
                  <div className="opportunity-hub-activity-card-heading">
                    <span className="opportunity-hub-activity-icon">
                      <Icon size={19} aria-hidden="true" />
                    </span>
                    <h3>{name}</h3>
                  </div>
                  <p>{description}</p>
                  <div className="opportunity-hub-empty-state" role="status">
                    <span>{emptyMessage || "Open collection"}</span>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      </div>
    </OpportunityHubLayout>
  )
}

export default OpportunityHubHome
