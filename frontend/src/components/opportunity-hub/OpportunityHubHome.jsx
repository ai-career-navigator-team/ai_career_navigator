import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Bookmark,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Clock3,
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
import { buildOpportunitySearchUrl } from '../../services/opportunitySearchLinks'
import OpportunityHubLayout from './OpportunityHubLayout'

const modules = [
  {
    title: 'Explore Opportunities',
    description: 'Search roles, programs, and experiences from across the web.',
    icon: Search,
    href: '#browse-by-category',
    action: 'Browse categories'
  },
  {
    title: 'Opportunity Analyzer',
    description: 'Review requirements and compare an opportunity with your goals.',
    icon: Sparkles,
    status: 'Coming soon'
  },
  {
    title: 'Explore Organizations',
    description: 'Explore organizations, People & Contacts, recruiters, and an AI Networking Assistant.',
    icon: Building2,
    status: 'Coming soon'
  },
  {
    title: 'My Opportunities',
    description: 'Keep your saved opportunities and application activity together.',
    icon: Bookmark,
    href: '#my-activity',
    action: 'View activity'
  }
]

const categories = [
  { name: 'Jobs', terms: 'jobs and job openings', icon: BriefcaseBusiness },
  { name: 'Internships', terms: 'internships', icon: GraduationCap },
  { name: 'Scholarships', terms: 'scholarships', icon: Award },
  { name: 'Academic programs', terms: 'short-term and long-term academic programs', icon: BookOpen },
  { name: 'Summer & winter schools', terms: 'summer schools and winter schools', icon: Sun },
  { name: 'Events & conferences', terms: 'events and conferences', icon: CalendarDays },
  { name: 'Volunteering', terms: 'volunteer opportunities', icon: HeartHandshake },
  { name: 'Competitions & hackathons', terms: 'competitions and hackathons', icon: Trophy },
  { name: 'Exchange programs', terms: 'student exchange programs', icon: Plane },
  { name: 'Research', terms: 'research opportunities', icon: FlaskConical }
]

const activityItems = [
  {
    title: 'Saved opportunities',
    description: 'Opportunities you save will be collected here.',
    emptyMessage: 'No saved opportunities yet.',
    icon: Bookmark
  },
  {
    title: 'Recent searches',
    description: 'Your recent searches will be easy to revisit.',
    emptyMessage: 'No recent searches yet.',
    icon: Clock3
  },
  {
    title: 'Applications',
    description: 'Keep track of opportunities you decide to pursue.',
    emptyMessage: 'No applications tracked yet.',
    icon: FileText
  }
]

function OpportunityHubHome() {
  const [searchTerm, setSearchTerm] = useState('')

  function handleSearchSubmit(event) {
    event.preventDefault()
    const url = buildOpportunitySearchUrl('opportunities', searchTerm)
    window.open(url, '_blank', 'noopener,noreferrer')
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

            <form className="opportunity-hub-search" onSubmit={handleSearchSubmit}>
              <Search size={21} aria-hidden="true" />
              <label className="opportunity-hub-visually-hidden" htmlFor="opportunity-search">
                Search opportunities
              </label>
              <input
                id="opportunity-search"
                type="search"
                value={searchTerm}
                onChange={event => setSearchTerm(event.target.value)}
                placeholder="Search roles, programs, or keywords"
                required
              />
              <button type="submit">
                Search the web
                <ArrowUpRight size={17} aria-hidden="true" />
              </button>
            </form>
            <p className="opportunity-hub-search-note">
              Opens external search results. Always verify details with the opportunity provider.
            </p>
          </div>

          <img
            className="opportunity-hub-magnifier"
            src={opportunityMagnifier}
            alt="AI Career mascot and opportunity icons beneath a magnifying glass."
          />
        </section>

        <section className="opportunity-hub-modules" aria-label="Job and Internship Hub modules">
          {modules.map(({ title, description, icon: Icon, href, action, status }) => (
            <article className="opportunity-hub-module" key={title}>
              <div className="opportunity-hub-module-icon">
                <Icon size={21} strokeWidth={2} aria-hidden="true" />
              </div>
              <h2>{title}</h2>
              <p>{description}</p>
              {href ? (
                <a className="opportunity-hub-module-link" href={href}>
                  {action}
                  <ArrowRight size={16} aria-hidden="true" />
                </a>
              ) : (
                <span className="opportunity-hub-module-status">{status}</span>
              )}
            </article>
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
              <p>Choose a path to start an external web search.</p>
            </div>
          </div>

          <div className="opportunity-hub-category-grid">
            {categories.map(({ name, terms, icon: Icon }) => (
              <a
                className="opportunity-hub-category"
                href={buildOpportunitySearchUrl(terms)}
                key={name}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="opportunity-hub-category-icon">
                  <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
                </span>
                <span>{name}</span>
                <ArrowUpRight size={16} className="opportunity-hub-category-arrow" aria-hidden="true" />
              </a>
            ))}
          </div>
          <p className="opportunity-hub-disclaimer">
            Search results are provided by external websites and are not verified or endorsed by AI Career.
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
            {activityItems.map(({ title, description, emptyMessage, icon: Icon }) => (
              <article className="opportunity-hub-activity-card" key={title}>
                <div className="opportunity-hub-activity-card-heading">
                  <span className="opportunity-hub-activity-icon">
                    <Icon size={19} aria-hidden="true" />
                  </span>
                  <h3>{title}</h3>
                </div>
                <p>{description}</p>
                <div className="opportunity-hub-empty-state" role="status">
                  <span>{emptyMessage}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </OpportunityHubLayout>
  )
}

export default OpportunityHubHome
