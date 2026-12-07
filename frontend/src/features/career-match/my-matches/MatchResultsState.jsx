import {
  AlertCircle,
  BriefcaseBusiness,
  SearchX,
  RefreshCw,
  Activity
} from 'lucide-react'

function StateMessage({
  icon: Icon,
  title,
  description,
  action,
  onAction,
  disabled = false,
  error = false
}) {
  return (
    <section className={`match-state-panel ${error ? 'match-state-panel--error' : ''}`}>
      <span className="match-state-panel__icon">
        <Icon size={32} aria-hidden="true" />
      </span>
      <div role={error ? 'alert' : 'status'}>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <button
        type="button"
        className="match-state-panel__button"
        onClick={onAction}
        disabled={disabled}
      >
        {action}
      </button>
    </section>
  )
}

function LoadingSkeleton({ view }) {
  return (
    <section
      className="match-results-loading"
      role="status"
      aria-busy="true"
      aria-label="Loading career matches"
    >
      <div className="match-state-feedback">
        <RefreshCw
          size={22}
          className="match-state-spinner"
          aria-hidden="true"
        />
        <div>
          <strong>Loading career matches...</strong>
          <p>Getting the available career data.</p>
        </div>
      </div>

      <div
        className={`my-matches-results my-matches-results--${view}`}
        aria-hidden="true"
      >
        {Array.from({ length: 6 }, (_, index) => (
          <div className="match-skeleton-card" key={index}>
            <span className="match-skeleton skeleton-icon" />
            <span className="match-skeleton skeleton-title" />
            <span className="match-skeleton" />
            <span className="match-skeleton skeleton-short" />
            <span className="match-skeleton skeleton-score" />
            <span className="match-skeleton skeleton-progress" />
            <div className="skeleton-actions">
              <span className="match-skeleton" />
              <span className="match-skeleton" />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function MatchResultsState({
  loadState,
  isLoading,
  isRecalculating,
  loadError,
  totalMatches,
  visibleCount,
  search,
  view,
  onRetry,
  onClearFilters
}) {
  const busy = isLoading || isRecalculating

  if (loadState === 'loading') {
    return <LoadingSkeleton view={view} />
  }

  if (loadState === 'error') {
    return (
      <StateMessage
        icon={AlertCircle}
        title="Career matches could not be loaded"
        description={loadError || 'Please try again.'}
        action="Retry loading"
        onAction={onRetry}
        disabled={busy}
        error
      />
    )
  }

  if (loadState !== 'success') return null

  return (
    <>
      {busy && (
        <div
          className="match-state-feedback"
          role="status"
        >
          {isRecalculating ? (
            <Activity size={22} aria-hidden="true" />
          ) : (
            <RefreshCw
              size={22}
              className="match-state-spinner"
              aria-hidden="true"
            />
          )}
          <div>
            <strong>
              {isRecalculating
                ? 'Recalculating career matches...'
                : 'Refreshing career matches...'}
            </strong>
            <p>Your previous results remain available.</p>
          </div>
        </div>
      )}

      {totalMatches === 0 && (
        <StateMessage
          icon={BriefcaseBusiness}
          title="No career matches are available"
          description="There are no career recommendations to display right now."
          action="Refresh matches"
          onAction={onRetry}
          disabled={busy}
        />
      )}

      {totalMatches > 0 && visibleCount === 0 && (
        <StateMessage
          icon={SearchX}
          title={search.trim()
            ? 'No search results'
            : 'No matching careers'}
          description={search.trim()
            ? `No careers match "${search.trim()}". Try another search or clear your filters.`
            : 'Try changing your category or match level filters.'}
          action="Clear filters"
          onAction={onClearFilters}
        />
      )}
    </>
  )
}
