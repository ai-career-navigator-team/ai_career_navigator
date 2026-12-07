import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Lightbulb,
  Search,
  Sparkles,
} from 'lucide-react'

import {
  optimizationCategories,
  optimizationPriorities,
} from './optimizationResultValidation'

import {
  sectionLabels,
  getOptimizationSuggestions,
  filterSuggestions,
  getSuggestionCounts,
} from './optimizationSuggestionsModel.js'

const defaults = {
  query: '',
  priority: 'all',
  section: 'all',
  category: 'all',
  sort: 'priority',
}

function SuggestionCard({ item }) {
  return (
    <article className="optimize-cv-panel optimize-suggestion-card">
      <div className="optimize-suggestion-heading">
        <Lightbulb size={22} aria-hidden="true" />
        <h3>{item.title}</h3>
        <span
          className="optimize-suggestion-priority"
          data-priority={item.priority}
        >
          {optimizationPriorities[item.priority]} Priority
        </span>
      </div>

      <div className="optimize-result-tags">
        <span>{sectionLabels[item.sectionId]}</span>
        {item.categoryId && (
          <span>{optimizationCategories[item.categoryId]}</span>
        )}
        <span>
          {item.status === 'proposed'
            ? 'Proposed Change'
            : 'Guidance Only'}
        </span>
      </div>

      <p dir="auto">{item.description}</p>

      <details className="optimize-suggestion-details">
        <summary>View Suggestion Details</summary>

        <div className="optimize-suggestion-detail-body">
          {item.status === 'proposed' ? (
            <div className="optimize-suggestion-comparison">
              <section>
                <h4>Original Content</h4>
                <p dir="auto">{item.original}</p>
              </section>
              <section>
                <h4>Suggested Content</h4>
                <p dir="auto">{item.suggested}</p>
              </section>
            </div>
          ) : (
            <p>
              No validated replacement text is available.
              Review this recommendation as guidance only.
            </p>
          )}

          <section>
            <h4>Why this change?</h4>
            <p dir="auto">{item.explanation}</p>
          </section>

          <section className="optimize-result-evidence">
            <h4>Evidence</h4>
            <p dir="auto">{item.evidence}</p>
          </section>

          <section>
            <h4>Expected Benefit</h4>
            <p dir="auto">
              {item.expectedBenefit ?? 'Not available'}
            </p>
          </section>

          <p className="optimize-cv-status">
            Review all proposed content for accuracy.
            Your original CV remains unchanged.
          </p>
        </div>
      </details>
    </article>
  )
}

export default function OptimizationSuggestions({
  result,
  context,
  onBack,
  onCompare,
  onReview,
}) {
  const [filters, setFilters] = useState(defaults)
  const heading = useRef(null)

  useEffect(() => {
    heading.current?.focus()
  }, [])

  const records = getOptimizationSuggestions(result, context)
  const counts = getSuggestionCounts(records ?? [])
  const visible = filterSuggestions(records ?? [], filters)

  const sections = [...new Set(
    (records ?? []).map(item => item.sectionId)
  )]

  const categories = [...new Set(
    (records ?? []).map(item => item.categoryId).filter(Boolean)
  )]

  function update(key, value) {
    setFilters(previous => ({ ...previous, [key]: value }))
  }

  return (
    <div className="optimize-cv optimize-suggestions">
      <button
        type="button"
        className="cv-builder-back-button optimize-cv-back"
        onClick={onBack}
        disabled={!onBack}
      >
        <ArrowLeft size={18} aria-hidden="true" />
        Back to Optimization Results
      </button>

      <section className="optimize-cv-hero">
        <div className="optimize-cv-icon">
          <Sparkles size={24} aria-hidden="true" />
        </div>
        <h1 ref={heading} tabIndex={-1}>
          AI Optimization Suggestions
        </h1>
        <p>
          Explore personalized recommendations to improve
          your CV while preserving your original information.
        </p>
        {records && result.provenance === 'demo' && (
          <p className="optimize-result-notice">
            Development preview — illustrative suggestions only.
          </p>
        )}
      </section>

      {!records ? (
        <section className="optimize-cv-panel" role="status">
          <h2>Suggestions Unavailable</h2>
          <p>No validated optimization results are available.</p>
        </section>
      ) : (
        <>
          {result.status === 'partial' && (
            <p className="optimize-result-notice">
              Partial results — additional suggestions may be unavailable.
            </p>
          )}

          <section className="optimize-result-summary-grid"
            aria-label="Available suggestion counts">
            {[
              ['Suggestions', counts.total],
              ['High Priority', counts.high],
              ['Medium Priority', counts.medium],
              ['Low Priority', counts.low],
            ].map(([label, value]) => (
              <article key={label}>
                <strong>{value}</strong>
                <p>{label}</p>
              </article>
            ))}
          </section>

          <section className="optimize-cv-panel">
            <h2>Explore Suggestions</h2>

            <label className="optimize-settings-field">
              <span className="optimize-suggestion-search-label">
                <Search size={18} aria-hidden="true" />
                Search Suggestions
              </span>
              <input
                type="search"
                placeholder="Search suggestions..."
                value={filters.query}
                onChange={event => update('query', event.target.value)}
              />
            </label>

            <div className="optimize-suggestion-filters">
              <label className="optimize-settings-field">
                Section
                <select value={filters.section}
                  onChange={event => update('section', event.target.value)}>
                  <option value="all">All Sections</option>
                  {sections.map(id => (
                    <option key={id} value={id}>{sectionLabels[id]}</option>
                  ))}
                </select>
              </label>

              <label className="optimize-settings-field">
                Priority
                <select value={filters.priority}
                  onChange={event => update('priority', event.target.value)}>
                  <option value="all">All Priorities</option>
                  {Object.entries(optimizationPriorities).map(([id, label]) => (
                    <option key={id} value={id}>{label}</option>
                  ))}
                </select>
              </label>

              <label className="optimize-settings-field">
                Category
                <select value={filters.category}
                  onChange={event => update('category', event.target.value)}>
                  <option value="all">All Categories</option>
                  {categories.map(id => (
                    <option key={id} value={id}>
                      {optimizationCategories[id]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="optimize-settings-field">
                Sort By
                <select value={filters.sort}
                  onChange={event => update('sort', event.target.value)}>
                  <option value="priority">Priority</option>
                  <option value="title">Title A–Z</option>
                </select>
              </label>
            </div>

            <div className="optimize-cv-actions">
              <button type="button"
                onClick={() => setFilters(defaults)}>
                Clear Filters
              </button>
            </div>

            <p role="status">
              Showing {visible.length} of {records.length} suggestions
            </p>
          </section>

          {visible.length ? (
            <div className="optimize-suggestion-list">
              {visible.map(item => (
                <SuggestionCard key={item.id} item={item} />
              ))}
            </div>
          ) : (
            <section className="optimize-cv-panel optimize-cv-empty">
              <Lightbulb size={28} aria-hidden="true" />
              <h2>
                {records.length
                  ? 'No Matching Suggestions'
                  : 'No Suggestions Available'}
              </h2>
              <p>
                {records.length
                  ? 'Try changing or clearing your filters.'
                  : 'No recommendations were provided in these results.'}
              </p>
            </section>
          )}

          <section className="optimize-cv-panel">
            <h2>Next Steps</h2>
            <p>
              Compare proposed changes before reviewing them.
              Review individual changes before applying them.
            </p>
            <div className="optimize-cv-actions">
              <button type="button"
                disabled={!onCompare || !records.some(
                  item => item.status === 'proposed'
                )}
                onClick={onCompare}>
                Compare Before &amp; After
              </button>
              <button type="button" onClick={onReview}
                disabled={!onReview || !records.some(item => item.status === 'proposed')}>
                Review &amp; Apply Changes
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
