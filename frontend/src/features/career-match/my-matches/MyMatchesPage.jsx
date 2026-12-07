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
  ChevronRight,
  CircleDollarSign,
  Cloud,
  Code2,
  Database,
  FileText,
  GitCompareArrows,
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
  Workflow} from 'lucide-react'
import { useUser } from '../../../context/UserContext'
import Sidebar from '../../../components/dashboard/Sidebar'
import mascotImage from '../../../assets/mascot.webp'
import '../career-match.css'
import { careerMatchService } from './careerMatchService'
import {
  createCareerMatchRequestManager,
  validateCareerMatchResult,
  reconcileComparisonIds
} from './careerMatchRequestManager'
import {
  filterAndSortMatches,
  getCareerMatchStats,
  getMatchLevel
} from './careerMatchUtils'
import { savedCareerRepository } from './savedCareerRepository'
import MatchHistoryPanel from './MatchHistoryPanel'
import MatchResultsState from './MatchResultsState'
import { careerMatchHistoryRepository } from './careerMatchHistoryRepository'
import MatchScoreBreakdown from './MatchScoreBreakdown'
import CareerDetailsDialog from './CareerDetailsDialog'
import CareerMatchSummary from './CareerMatchSummary'
import ProfileReadiness from './ProfileReadiness'
import CareerComparisonBar from './CareerComparisonBar'
import CareerComparisonReviewDialog from './CareerComparisonReviewDialog'
import {
  addCareerToComparison,
  createCareerComparisonRequest,
  getCareerComparisonProfileKey,
  getProfileScopedComparisonIds,
  removeCareerFromComparison,
  resolveCareerComparisonSelection
} from './careerComparisonUtils'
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
  isCompared,
  comparisonDisabled,
  onToggleSaved,
  onToggleCompared,
  onViewDetails
}) {
  const Icon = CAREER_ICONS[career.icon] ?? BriefcaseBusiness
  const score = career.demoCompatibilityPercent
  const matchLevel = getMatchLevel(score)
  const isAvailable = matchLevel !== null
  const levelClass = matchLevel?.value ?? 'unavailable'

  return (
    <article
      className={`my-matches-card ${isCompared ? 'my-matches-card--in-compare' : ''}`}
      data-career-id={career.id}
    >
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
            ? `${score}% ${source === 'demonstration' ? 'demonstration ' : ''}compatibility`
            : 'Compatibility score unavailable'
        }
        aria-valuemin={isAvailable ? 0 : undefined}
        aria-valuemax={isAvailable ? 100 : undefined}
        aria-valuenow={isAvailable ? score : undefined}
        aria-valuetext={isAvailable ? `${score}% ${source === 'demonstration' ? 'demonstration ' : ''}score` : undefined}
      >
        {isAvailable && (
          <span
            className="my-matches-card__progress-fill"
            style={{ width: `${score}%` }}
          />
        )}
      </div>

      <MatchScoreBreakdown career={career} source={source} />

      <div className="my-matches-card__actions">
        <button
          type="button"
          className="my-matches-card__details"
          onClick={() => onViewDetails(career.id)}
        >
          View Details
        </button>
        <button
          type="button"
          className="my-matches-card__compare"
          aria-label={`${isCompared ? 'Remove' : 'Add'} ${career.name} ${isCompared ? 'from' : 'to'} comparison`}
          aria-pressed={isCompared}
          disabled={comparisonDisabled && !isCompared}
          onClick={() => onToggleCompared(career.id)}
        >
          <GitCompareArrows size={14} aria-hidden="true" />
          {isCompared ? 'In Compare' : 'Compare'}
        </button>
      </div>
    </article>
  )
}

function MyMatchesPage() {
  const { profile } = useUser()
  return (
    <MyMatchesContent
      key={getCareerComparisonProfileKey(profile)}
      profile={profile}
    />
  )
}

function MyMatchesContent({ profile }) {
  const comparisonProfileKey = getCareerComparisonProfileKey(profile)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('current')
  const tabRefs = useRef([])
  const [requestManager] = useState(createCareerMatchRequestManager)
  const [isLoading, setIsLoading] = useState(true)
  const [historyError, setHistoryError] = useState('')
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
  const [comparisonSelection, setComparisonSelection] = useState(() => ({
    profileKey: comparisonProfileKey,
    careerIds: []
  }))
  const [comparisonAnnouncement, setComparisonAnnouncement] = useState('')
  const [isComparisonReviewOpen, setIsComparisonReviewOpen] = useState(false)

  useEffect(() => {
    const request = requestManager.begin('load')
    if (!request) return

    Promise.resolve()
      .then(() => {
        if (!requestManager.isCurrent(request)) return null

        setIsLoading(true)
        setIsRecalculating(false)
        setLoadError('')
        setRecalculateError('')

        return careerMatchService.listMatches({ profile })
      })
      .then(response => {
        if (!requestManager.isCurrent(request)) return

        const result = validateCareerMatchResult(response)

        setMatches(result.matches)
        setDataStatus(result)
        setLoadState('success')
        setComparisonSelection(current => ({
          ...current,
          careerIds: reconcileComparisonIds(
            current.careerIds,
            result.matches
          )
        }))
        setDetailsCareerId(current =>
          result.matches.some(career => career.id === current)
            ? current
            : ''
        )
        setIsComparisonReviewOpen(false)
      })
      .catch(error => {
        if (!requestManager.isCurrent(request)) return

        setLoadError(
          getErrorMessage(error, 'Career matches could not be loaded.')
        )
        setLoadState(current =>
          current === 'success' ? 'success' : 'error'
        )
      })
      .finally(() => {
        if (requestManager.finish(request)) {
          setIsLoading(false)
        }
      })

    return () => {
      requestManager.invalidate()
    }
  }, [loadAttempt, profile, requestManager])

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
  const selectedComparisonIds = getProfileScopedComparisonIds(
    comparisonSelection,
    comparisonProfileKey
  )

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
  const selectedComparison = useMemo(
    () => resolveCareerComparisonSelection(
      selectedComparisonIds.length >= 2 ? selectedComparisonIds : [],
      matches
    ),
    [matches, selectedComparisonIds]
  )
  const selectedComparisonCareers = useMemo(
    () => selectedComparisonIds
      .map(careerId => matches.find(career => career.id === careerId))
      .filter(Boolean),
    [matches, selectedComparisonIds]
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
    if (requestManager.isBusy() || isLoading) return

    setIsLoading(true)
    setLoadState(current =>
      current === 'success' ? 'success' : 'loading'
    )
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

  function handleToggleCompared(careerId) {
    const career = matches.find(match => match.id === careerId)
    if (!career) {
      setComparisonAnnouncement('That career is not available for comparison.')
      return
    }

    const isSelected = selectedComparisonIds.includes(careerId)
    const result = isSelected
      ? {
          careerIds: removeCareerFromComparison(selectedComparisonIds, careerId),
          reason: 'removed'
        }
      : addCareerToComparison(selectedComparisonIds, careerId, matches)

    setComparisonSelection({
      profileKey: comparisonProfileKey,
      careerIds: result.careerIds
    })
    setComparisonAnnouncement({
      added: `${career.name} added to comparison. ${result.careerIds.length} of 3 careers selected.`,
      removed: `${career.name} removed from comparison. ${result.careerIds.length} of 3 careers selected.`,
      'already-selected': `${career.name} is already selected for comparison.`,
      'selection-limit': 'You can compare up to three careers. Remove one before adding another.',
      'invalid-career': 'That career is not available for comparison.'
    }[result.reason])
  }

  function handleRemoveCompared(careerId) {
    const career = matches.find(match => match.id === careerId)
    const careerIds = removeCareerFromComparison(selectedComparisonIds, careerId)

    setComparisonSelection({
      profileKey: comparisonProfileKey,
      careerIds
    })
    setComparisonAnnouncement(
      career
        ? `${career.name} removed from comparison. ${careerIds.length} of 3 careers selected.`
        : 'Career removed from comparison.'
    )
  }

  function handleClearComparison() {
    setComparisonSelection({
      profileKey: comparisonProfileKey,
      careerIds: []
    })
    setComparisonAnnouncement('All careers removed from comparison.')
    setIsComparisonReviewOpen(false)
  }

  function handleCompareSelection() {
    const request = createCareerComparisonRequest(selectedComparisonIds, matches)
    if (!request) {
      setComparisonAnnouncement('Select at least two available careers to compare.')
      return
    }

    setIsComparisonReviewOpen(true)
  }

  async function handleRecalculate() {
    if (isLoading || loadState !== 'success') return

    const request = requestManager.begin('recalculate')
    if (!request) return

    setIsRecalculating(true)
    setRecalculateError('')

    try {
      const response = await careerMatchService.recalculateMatches({
        profile
      })

      if (!requestManager.isCurrent(request)) return

      const result = validateCareerMatchResult(response)

      setMatches(result.matches)
      setDataStatus(result)
      setLoadState('success')
      setComparisonSelection(current => ({
        ...current,
        careerIds: reconcileComparisonIds(
          current.careerIds,
          result.matches
        )
      }))
      setDetailsCareerId(current =>
        result.matches.some(career => career.id === current)
          ? current
          : ''
      )
      setIsComparisonReviewOpen(false)

      if (result.source === 'connected') {
        try {
          careerMatchHistoryRepository.save(profile, {
            id: result.id,
            generatedAt: result.generatedAt,
            source: result.source,
            matches: result.matches
          })
          setHistoryError('')
        } catch {
          setHistoryError(
            'Matches updated, but Match History could not be saved.'
          )
        }
      }
    } catch (error) {
      if (!requestManager.isCurrent(request)) return

      setRecalculateError(
        getErrorMessage(error, 'Career matches could not be recalculated.')
      )
    } finally {
      if (requestManager.finish(request)) {
        setIsRecalculating(false)
      }
    }
  }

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
                disabled={isRecalculating || isLoading || loadState !== 'success'}
              >
                <Activity size={17} aria-hidden="true" />
                {isRecalculating ? 'Recalculating…' : 'Recalculate Matches'}
              </button>
            </section>

            {dataStatus?.source === 'demonstration' && (
              <aside className="my-matches-demo-notice" role="note">
                <strong>Demonstration data</strong>
                <span>
                  Sample recommendations and scores are not personalized or AI-generated.
                </span>
              </aside>
            )}

            {recalculateError && (
              <div className="my-matches-alert" role="alert">
                <span>{recalculateError}</span>
                <button
                  type="button"
                  onClick={handleRecalculate}
                  disabled={isRecalculating || isLoading || loadState !== 'success'}
                >
                  Retry
                </button>
              </div>
            )}

            {historyError && (
              <div className="my-matches-alert" role="alert">
                {historyError}
              </div>
            )}

            {loadError && loadState === 'success' && (
              <div className="my-matches-alert" role="alert">
                <span>{loadError}</span>
                <button
                  type="button"
                  onClick={retryLoadingMatches}
                  disabled={isLoading || isRecalculating}
                >
                  Retry loading
                </button>
              </div>
            )}

            {savedError && (
              <div className="my-matches-alert" role="alert">
                {savedError}
              </div>
            )}

            <CareerMatchSummary
              stats={stats}
              savedReady={savedState === 'ready'}
            />
            <ProfileReadiness dataStatus={dataStatus} />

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

            <div className="sr-only" role="status" aria-live="polite">
              {comparisonAnnouncement}
            </div>

            <CareerComparisonBar
              careers={selectedComparisonCareers}
              source={dataStatus?.source}
              onRemove={handleRemoveCompared}
              onClear={handleClearComparison}
              onCompare={handleCompareSelection}
            />

            <MatchResultsState
                loadState={loadState}
                isLoading={isLoading}
                isRecalculating={isRecalculating}
                loadError={loadError}
                totalMatches={matches.length}
                visibleCount={visibleMatches.length}
                search={filters.search}
                view={view}
                onRetry={retryLoadingMatches}
                onClearFilters={clearFilters}
              />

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
                    isCompared={selectedComparisonIds.includes(career.id)}
                    comparisonDisabled={selectedComparisonIds.length >= 3}
                    onToggleSaved={handleToggleSaved}
                    onToggleCompared={handleToggleCompared}
                    onViewDetails={setDetailsCareerId}
                  />
                ))}
              </section>
            )}

            {selectedDetailsCareer && (
              <CareerDetailsDialog
                key={selectedDetailsCareer.id}
                career={selectedDetailsCareer}
                source={dataStatus?.source}
                isSaved={savedCareerIds.includes(selectedDetailsCareer.id)}
                savedReady={savedState === 'ready'}
                saveError={saveActionError}
                isCompared={selectedComparisonIds.includes(selectedDetailsCareer.id)}
                comparisonDisabled={selectedComparisonIds.length >= 3}
                onToggleSaved={handleToggleSaved}
                onToggleCompared={handleToggleCompared}
                onClose={() => setDetailsCareerId('')}
              />
            )}
            {isComparisonReviewOpen && selectedComparison.isValid && (
              <CareerComparisonReviewDialog
                careers={selectedComparison.careers}
                source={dataStatus?.source}
                onClose={() => setIsComparisonReviewOpen(false)}
              />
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
            <MatchHistoryPanel profile={profile} />
          </div>
        </main>
      </div>
    </div>
  )
}

export default MyMatchesPage
