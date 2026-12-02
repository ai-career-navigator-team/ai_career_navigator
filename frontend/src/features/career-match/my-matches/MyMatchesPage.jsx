import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Bot,
  Brain,
  BriefcaseBusiness,
  Building2,
  CheckSquare,
  ChevronRight,
  CircleDollarSign,
  Cloud,
  Code2,
  Compass,
  Database,
  FileText,
  LayoutGrid,
  Leaf,
  Lightbulb,
  List,
  ListChecks,
  Megaphone,
  Menu,
  Palette,
  Search,
  Settings2,
  Shapes,
  ShieldCheck,
  Workflow,
  X
} from 'lucide-react'
import { useUser } from '../../../context/UserContext'
import Sidebar from '../../../components/dashboard/Sidebar'
import mascotImage from '../../../assets/mascot.png'
import '../career-match.css'
import { careerMatchService } from './careerMatchService'
import {
  filterAndSortMatches,
  getCareerMatchStats,
  getMatchLevel
} from './careerMatchUtils'
import { savedCareerRepository } from './savedCareerRepository'
import MatchHistoryPanel from './MatchHistoryPanel'
import './my-matches.css'

const CAREER_ICONS = {
  lightbulb: Lightbulb,
  bot: Bot,
  palette: Palette,
  code: Code2,
  database: Database,
  brain: Brain,
  chart: Activity,
  briefcase: BriefcaseBusiness,
  checklist: ListChecks,
  shield: ShieldCheck,
  cloud: Cloud,
  settings: Settings2,
  dollar: CircleDollarSign,
  megaphone: Megaphone,
  building: Building2,
  shapes: Shapes,
  search: Search,
  workflow: Workflow,
  file: FileText,
  leaf: Leaf
}

const INITIAL_FILTERS = {
  search: '',
  category: 'all',
  matchLevel: 'all',
  sort: 'highest'
}

function getErrorMessage(error, fallback) {
  return error instanceof Error ? error.message : fallback
}

function CareerCard({
  career,
  isSaved,
  source,
  savedReady,
  onToggleSaved,
  onViewDetails
}) {
  const Icon = CAREER_ICONS[career.icon] ?? BriefcaseBusiness
  const score = career.demoCompatibilityPercent
  const matchLevel = getMatchLevel(score)
  const isAvailable = Number.isFinite(score)
  const levelClass = matchLevel?.value ?? 'unavailable'

  return (
    <article className="my-matches-card" data-career-id={career.id}>
      <div className="my-matches-card__top">
        <span className="my-matches-card__icon" aria-hidden="true">
          <Icon size={21} strokeWidth={1.9} />
        </span>
        <span className="my-matches-card__category">{career.category}</span>
        <button
          type="button"
          className="my-matches-card__bookmark"
          aria-label={`${isSaved ? 'Remove' : 'Save'} ${career.name} ${isSaved ? 'from' : 'to'} Saved Careers`}
          aria-pressed={isSaved}
          disabled={!savedReady}
          onClick={() => onToggleSaved(career.id)}
        >
          {isSaved
            ? <BookmarkCheck size={19} aria-hidden="true" />
            : <Bookmark size={19} aria-hidden="true" />
          }
        </button>
      </div>

      <h2 className="my-matches-card__title">{career.name}</h2>
      <p className="my-matches-card__description">{career.description}</p>

      <div className="my-matches-card__match">
        <div className="my-matches-card__match-copy">
          <span className="my-matches-card__match-label">
            {isAvailable && source === 'demonstration'
              ? 'Demo compatibility'
              : 'Compatibility'
            }
          </span>
          <span className={`my-matches-card__level my-matches-card__level--${levelClass}`}>
            {isAvailable
              ? `${matchLevel.label}${source === 'demonstration' ? ' · Demo' : ''}`
              : 'Unavailable'
            }
          </span>
        </div>
        <strong className="my-matches-card__score">
          {isAvailable ? `${score}%` : 'N/A'}
        </strong>
      </div>

      <div
        className={`my-matches-card__progress ${isAvailable ? '' : 'my-matches-card__progress--unavailable'}`}
        role={isAvailable ? 'progressbar' : 'img'}
        aria-label={
          isAvailable
            ? `${score}% demonstration compatibility`
            : 'Compatibility score unavailable'
        }
        aria-valuemin={isAvailable ? 0 : undefined}
        aria-valuemax={isAvailable ? 100 : undefined}
        aria-valuenow={isAvailable ? score : undefined}
        aria-valuetext={isAvailable ? `${score}% demonstration score` : undefined}
      >
        {isAvailable && (
          <span
            className="my-matches-card__progress-fill"
            style={{ width: `${score}%` }}
          />
        )}
      </div>

      <div className="my-matches-card__actions">
        <button
          type="button"
          className="my-matches-card__details"
          onClick={() => onViewDetails(career.id)}
        >
          View Details
        </button>
      </div>
    </article>
  )
}

function MyMatchesPage() {
  const { profile } = useUser()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('current')
  const tabRefs = useRef([])
  const [loadState, setLoadState] = useState('loading')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [matches, setMatches] = useState([])
  const [dataStatus, setDataStatus] = useState(null)
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [view, setView] = useState('grid')
  const [, refreshSavedCareers] = useReducer(revision => revision + 1, 0)
  const [saveActionError, setSaveActionError] = useState('')
  const [recalculateError, setRecalculateError] = useState('')
  const [isRecalculating, setIsRecalculating] = useState(false)
  const [detailsCareerId, setDetailsCareerId] = useState('')

  useEffect(() => {
    let active = true

    careerMatchService.listMatches({ profile })
      .then(result => {
        if (!Array.isArray(result.matches)) {
          throw new Error('Career Match returned an invalid results format.')
        }
        if (!active) return

        setMatches(result.matches)
        setDataStatus(result)
        setLoadState('success')
      })
      .catch(error => {
        if (!active) return
        setLoadError(getErrorMessage(error, 'Career matches could not be loaded.'))
        setLoadState('error')
      })

    return () => {
      active = false
    }
  }, [loadAttempt, profile])

  const savedData = (() => {
    try {
      return {
        ids: savedCareerRepository.list({
          email: profile.email,
          username: profile.username
        }),
        status: 'ready',
        error: ''
      }
    } catch (error) {
      return {
        ids: [],
        status: 'error',
        error: getErrorMessage(error, 'Saved Careers could not be loaded.')
      }
    }
  })()

  const savedCareerIds = savedData.ids
  const savedState = savedData.status
  const savedError = saveActionError || savedData.error

  const categories = useMemo(
    () => [...new Set(matches.map(career => career.category))]
      .sort((first, second) => first.localeCompare(second)),
    [matches]
  )

  const visibleMatches = useMemo(
    () => filterAndSortMatches(matches, filters),
    [filters, matches]
  )

  const stats = useMemo(
    () => getCareerMatchStats(matches, savedCareerIds),
    [matches, savedCareerIds]
  )

  const selectedDetailsCareer = useMemo(
    () => matches.find(career => career.id === detailsCareerId),
    [detailsCareerId, matches]
  )

  function closeSidebar() {
    setSidebarOpen(false)
  }

  function handleTabKeyDown(event, currentIndex) {
    let nextIndex
    const tabCount = 2

    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % tabCount
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + tabCount) % tabCount
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = tabCount - 1
    } else {
      return
    }

    event.preventDefault()
    setActiveTab(nextIndex === 0 ? 'current' : 'history')
    tabRefs.current[nextIndex]?.focus()
  }

  function updateFilter(key, value) {
    setFilters(current => ({ ...current, [key]: value }))
  }

  function clearFilters() {
    setFilters(INITIAL_FILTERS)
  }

  function retryLoadingMatches() {
    setLoadState('loading')
    setLoadError('')
    setLoadAttempt(attempt => attempt + 1)
  }

  function handleToggleSaved(careerId) {
    setSaveActionError('')

    try {
      if (savedCareerIds.includes(careerId)) {
        savedCareerRepository.remove(profile, careerId)
      } else {
        savedCareerRepository.save(profile, careerId)
      }

      refreshSavedCareers()
    } catch (error) {
      setSaveActionError(getErrorMessage(error, 'This career could not be saved.'))
    }
  }

  async function handleRecalculate() {
    setIsRecalculating(true)
    setRecalculateError('')

    try {
      const result = await careerMatchService.recalculateMatches({ profile })
      if (!Array.isArray(result.matches)) {
        throw new Error('Career Match returned an invalid recalculation result.')
      }

      setMatches(result.matches)
      setDataStatus(result)
    } catch (error) {
      setRecalculateError(
        getErrorMessage(error, 'Career matches could not be recalculated.')
      )
    } finally {
      setIsRecalculating(false)
    }
  }

  const profileIncomplete = !dataStatus?.profileComplete
  const skillsUnavailable = dataStatus && !dataStatus.skillsAvailable
  const careerTestIncomplete = dataStatus && !dataStatus.careerTestCompleted
  const filtersAreClear =
    filters.search === '' &&
    filters.category === 'all' &&
    filters.matchLevel === 'all' &&
    filters.sort === 'highest'

  return (
    <div className="career-match-page my-matches-page">
      {sidebarOpen && (
        <button
          type="button"
          className="career-match-page__overlay"
          onClick={closeSidebar}
          aria-label="Close navigation menu"
        />
      )}

      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />

      <div className="career-match-page__content">
        <header className="career-match-header my-matches-header">
          <button
            type="button"
            className="career-match-header__menu"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={sidebarOpen}
          >
            <Menu size={23} />
          </button>

          <span className="career-match-header__divider" aria-hidden="true" />

          <Link className="my-matches-header__brand" to="/" aria-label="AI Career home">
            <img src={mascotImage} alt="" />
            <span>AI CAREER</span>
          </Link>

          <span className="career-match-header__divider my-matches-header__second-divider" aria-hidden="true" />

          <span className="my-matches-header__page-title">My Matches</span>

          <Link
            className="my-matches-header__back"
            to="/career-match"
            aria-label="Back to Career Match"
          >
            <ArrowLeft size={17} aria-hidden="true" />
            <span>Back</span>
          </Link>
        </header>

        <main className="my-matches-main">
          <nav className="my-matches-breadcrumbs" aria-label="Breadcrumb">
            <ol>
              <li><Link to="/">Home</Link></li>
              <li>
                <ChevronRight size={14} aria-hidden="true" />
                <Link to="/career-match">Career Match</Link>
              </li>
              <li aria-current="page">
                <ChevronRight size={14} aria-hidden="true" />
                <span>My Matches</span>
              </li>
            </ol>
          </nav>

          <div
            className="my-matches-tabs"
            role="tablist"
            aria-label="My Matches views"
            aria-orientation="horizontal"
          >
            <button
              ref={element => { tabRefs.current[0] = element }}
              id="my-matches-tab-current"
              className="my-matches-tab"
              type="button"
              role="tab"
              aria-selected={activeTab === 'current'}
              aria-controls="my-matches-panel-current"
              tabIndex={activeTab === 'current' ? 0 : -1}
              onClick={() => setActiveTab('current')}
              onKeyDown={event => handleTabKeyDown(event, 0)}
            >
              Current Matches
            </button>
            <button
              ref={element => { tabRefs.current[1] = element }}
              id="my-matches-tab-history"
              className="my-matches-tab"
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              aria-controls="my-matches-panel-history"
              tabIndex={activeTab === 'history' ? 0 : -1}
              onClick={() => setActiveTab('history')}
              onKeyDown={event => handleTabKeyDown(event, 1)}
            >
              Match History
            </button>
          </div>

          <div
            id="my-matches-panel-current"
            className="my-matches-tab-panel"
            role="tabpanel"
            aria-labelledby="my-matches-tab-current"
            tabIndex={0}
            hidden={activeTab !== 'current'}
          >
            <section className="my-matches-intro" aria-labelledby="my-matches-title">
              <div>
                <p className="my-matches-eyebrow">CAREER DISCOVERY</p>
                <h1 id="my-matches-title">My Matches</h1>
                <p className="my-matches-intro__description">
                  Discover careers that align with your personality, skills,
                  interests and ambitions.
                </p>
              </div>

              <button
                type="button"
                className="my-matches-recalculate"
                onClick={handleRecalculate}
                disabled={isRecalculating}
              >
                <Activity size={17} aria-hidden="true" />
                {isRecalculating ? 'Recalculating…' : 'Recalculate Matches'}
              </button>
            </section>

            {dataStatus?.source === 'demonstration' && (
              <aside className="my-matches-demo-notice" role="note">
                <strong>Demonstration data</strong>
                <span>
                  Sample scores are not personalized or AI-generated.
                  {careerTestIncomplete && ' No completed Career Test is connected.'}
                  {profileIncomplete && ' Your profile is incomplete.'}
                  {skillsUnavailable && ' Skills data is unavailable.'}
                </span>
              </aside>
            )}

            {recalculateError && (
              <div className="my-matches-alert" role="alert">
                <span>{recalculateError}</span>
                <button type="button" onClick={handleRecalculate}>
                  Retry
                </button>
              </div>
            )}

            {savedError && (
              <div className="my-matches-alert" role="alert">
                {savedError}
              </div>
            )}

            <section className="my-matches-stats" aria-label="Match summary">
              <article className="my-matches-stat">
                <span className="my-matches-stat__icon" aria-hidden="true">
                  <Compass size={18} />
                </span>
                <div>
                  <span className="my-matches-stat__value">{stats.careerMatches}</span>
                  <span className="my-matches-stat__label">Career Matches</span>
                </div>
              </article>
              <article className="my-matches-stat">
                <span className="my-matches-stat__icon" aria-hidden="true">
                  <CheckSquare size={18} />
                </span>
                <div>
                  <span className="my-matches-stat__value">{stats.strongMatches}</span>
                  <span className="my-matches-stat__label">Strong Matches</span>
                </div>
              </article>
              <article className="my-matches-stat">
                <span className="my-matches-stat__icon" aria-hidden="true">
                  <BookmarkCheck size={18} />
                </span>
                <div>
                  <span className="my-matches-stat__value">
                    {savedState === 'ready' ? stats.savedCareers : '—'}
                  </span>
                  <span className="my-matches-stat__label">Saved Careers</span>
                </div>
              </article>
            </section>

            <section className="my-matches-controls" aria-label="Search and filter careers">
              <label className="my-matches-search">
                <Search size={18} aria-hidden="true" />
                <span className="sr-only">Search careers</span>
                <input
                  type="search"
                  value={filters.search}
                  onChange={event => updateFilter('search', event.target.value)}
                  placeholder="Search careers, categories or skills"
                />
              </label>

              <label className="my-matches-select">
                <span className="sr-only">Career category</span>
                <select
                  value={filters.category}
                  onChange={event => updateFilter('category', event.target.value)}
                >
                  <option value="all">All categories</option>
                  {categories.map(category => (
                    <option value={category} key={category}>{category}</option>
                  ))}
                </select>
              </label>

              <label className="my-matches-select">
                <span className="sr-only">Match level</span>
                <select
                  value={filters.matchLevel}
                  onChange={event => updateFilter('matchLevel', event.target.value)}
                >
                  <option value="all">All match levels</option>
                  <option value="strong">Strong Match</option>
                  <option value="good">Good Match</option>
                  <option value="moderate">Moderate Match</option>
                  <option value="low">Low Match</option>
                  <option value="unavailable">Compatibility unavailable</option>
                </select>
              </label>

              <label className="my-matches-select my-matches-select--sort">
                <span className="sr-only">Sort careers</span>
                <select
                  value={filters.sort}
                  onChange={event => updateFilter('sort', event.target.value)}
                >
                  <option value="highest">Highest match</option>
                  <option value="lowest">Lowest match</option>
                  <option value="alphabetical">Alphabetical</option>
                </select>
              </label>

              <button
                type="button"
                className="my-matches-clear"
                onClick={clearFilters}
                disabled={filtersAreClear}
              >
                Clear filters
              </button>

              <div className="my-matches-view-toggle" aria-label="Results view">
                <button
                  type="button"
                  aria-label="Grid view"
                  aria-pressed={view === 'grid'}
                  onClick={() => setView('grid')}
                >
                  <LayoutGrid size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  aria-pressed={view === 'list'}
                  onClick={() => setView('list')}
                >
                  <List size={18} aria-hidden="true" />
                </button>
              </div>
            </section>

            <div className="my-matches-results-summary" aria-live="polite">
              {loadState === 'success' && (
                <span>
                  Showing {visibleMatches.length} of {matches.length} careers
                </span>
              )}
            </div>

            {loadState === 'loading' && (
              <section className="my-matches-state" role="status" aria-busy="true">
                <span className="my-matches-state__spinner" aria-hidden="true" />
                <h2>Loading career matches…</h2>
                <p>Getting the available career data.</p>
              </section>
            )}

            {loadState === 'error' && (
              <section className="my-matches-state" role="alert">
                <h2>Career matches could not be loaded</h2>
                <p>{loadError}</p>
                <button type="button" onClick={retryLoadingMatches}>Retry loading</button>
              </section>
            )}

            {loadState === 'success' && matches.length === 0 && (
              <section className="my-matches-state">
                <h2>No career matches are available</h2>
                <p>There are no career results to display right now.</p>
              </section>
            )}

            {loadState === 'success' && matches.length > 0 && visibleMatches.length === 0 && (
              <section className="my-matches-state">
                <h2>{filters.search ? 'No search results' : 'No matching careers'}</h2>
                <p>
                  {filters.search
                    ? `No careers match "${filters.search}". Try another term or clear your filters.`
                    : 'Try changing your category or match level filters.'
                  }
                </p>
                <button type="button" onClick={clearFilters}>Clear filters</button>
              </section>
            )}

            {loadState === 'success' && visibleMatches.length > 0 && (
              <section
                className={`my-matches-results my-matches-results--${view}`}
                aria-label="Career matches"
              >
                {visibleMatches.map(career => (
                  <CareerCard
                    key={career.id}
                    career={career}
                    source={dataStatus?.source}
                    isSaved={savedCareerIds.includes(career.id)}
                    savedReady={savedState === 'ready'}
                    onToggleSaved={handleToggleSaved}
                    onViewDetails={setDetailsCareerId}
                  />
                ))}
              </section>
            )}

            {selectedDetailsCareer && (
              <div className="my-matches-details-notice" role="status">
                <div>
                  <strong>{selectedDetailsCareer.name}</strong>
                  <p>
                    Full career details for ID <code>{selectedDetailsCareer.id}</code> will
                    be available in STEP 03.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailsCareerId('')}
                  aria-label="Dismiss career details notice"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          <div
            id="my-matches-panel-history"
            className="my-matches-tab-panel"
            role="tabpanel"
            aria-labelledby="my-matches-tab-history"
            tabIndex={0}
            hidden={activeTab !== 'history'}
          >
            <MatchHistoryPanel />
          </div>
        </main>
      </div>
    </div>
  )
}

export default MyMatchesPage
