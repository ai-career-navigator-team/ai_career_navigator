import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

import {
  optimizationCategories,
  optimizationPriorities,
} from './optimizationResultValidation'

import {
  sectionLabels,
} from './optimizationSuggestionsModel.js'

import {
  getComparisonModel,
  getVisibleChanges,
  getTextDifference,
} from './optimizationComparisonModel.js'

const defaults = {
  section: 'all',
  priority: 'all',
  category: 'all',
}

function score(value) {
  return value == null ? 'Unavailable' : `${value}/100`
}

function difference(value) {
  if (value == null) return 'Unavailable'
  return `${value > 0 ? '+' : ''}${value}`
}

function ComparisonText({ item, highlight }) {
  const diff = getTextDifference(item.original, item.suggested)

  return (
    <div className="optimize-comparison-columns">
      <section className="optimize-comparison-content">
        <h3>Original Content</h3>
        <p dir="auto">
          {highlight && diff ? (
            <>
              {diff.leading}
              <del>{diff.removed}</del>
              {diff.trailing}
            </>
          ) : item.original}
        </p>
      </section>

      <section className="optimize-comparison-content">
        <h3>Proposed Content</h3>
        <p dir="auto">
          {highlight && diff ? (
            <>
              {diff.leading}
              <ins>{diff.added}</ins>
              {diff.trailing}
            </>
          ) : item.suggested}
        </p>
      </section>
    </div>
  )
}

function ScoreBreakdown({ model }) {
  return (
    <section className="optimize-cv-panel">
      <h2>Score Comparison</h2>
      <p>Projected scores are estimates, not verified outcomes.</p>

      <div className="optimize-comparison-scores">
        {Object.entries(optimizationCategories).map(([id, label]) => {
          const category = model.categories.find(item => item.id === id)
          const original = category?.original ?? null
          const projected = category?.projected ?? null

          const delta = original == null || projected == null
            ? null
            : Math.round((projected - original) * 10) / 10

          return (
            <article key={id}>
              <h3>{label}</h3>

              {[
                ['Original', original],
                ['Projected', projected],
              ].map(([name, value]) => (
                <div className="optimize-comparison-score-row"
                  key={name}>
                  <span>{name}</span>
                  <strong>{score(value)}</strong>
                  {value != null && (
                    <div className="optimize-comparison-track"
                      aria-hidden="true">
                      <span data-series={name}
                        style={{ width: `${value}%` }} />
                    </div>
                  )}
                </div>
              ))}

              <p>Potential change: {difference(delta)}</p>
            </article>
          )
        })}
      </div>
    </section>
  )
}

export default function OptimizationComparison({
  result,
  context,
  onBack,
  onSuggestions,
  onReview,
}) {
  const heading = useRef(null)
  const [filters, setFilters] = useState(defaults)
  const [selectedId, setSelectedId] = useState(null)
  const [highlight, setHighlight] = useState(true)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    heading.current?.focus()
  }, [])

  const model = getComparisonModel(result, context)
  const changes = getVisibleChanges(model, filters)

  const selectedIndex = Math.max(
    0, changes.findIndex(item => item.id === selectedId)
  )

  const selected = changes[selectedIndex]

  function updateFilter(key, value) {
    setFilters(previous => ({ ...previous, [key]: value }))
    setSelectedId(null)
  }

  function move(offset) {
    const next = changes[selectedIndex + offset]
    if (next) setSelectedId(next.id)
  }

  const sections = [...new Set(
    (model?.changes ?? []).map(item => item.sectionId)
  )]

  const categories = [...new Set(
    (model?.changes ?? []).map(item => item.categoryId)
  )]

  return (
    <div className="optimize-cv optimize-comparison">
      <button type="button"
        className="cv-builder-back-button optimize-cv-back"
        onClick={onBack}
        disabled={!onBack}>
        <ArrowLeft size={18} aria-hidden="true" />
        Back to Optimization Results
      </button>

      <section className="optimize-cv-hero">
        <div className="optimize-cv-icon">
          <ArrowLeftRight size={24} aria-hidden="true" />
        </div>

        <h1 ref={heading} tabIndex={-1}>
          Before &amp; After Comparison
        </h1>

        <p>
          Compare original content with proposed improvements
          before deciding which changes to apply.
        </p>

        {model?.demo && (
          <p className="optimize-result-notice">
            Development preview — illustrative data only.
          </p>
        )}
      </section>

      {!model ? (
        <section className="optimize-cv-panel" role="status">
          <h2>Comparison Unavailable</h2>
          <p>No validated optimization results are available.</p>
        </section>
      ) : (
        <>
          {model.partial && (
            <p className="optimize-result-notice">
              Partial results — some comparisons may be unavailable.
            </p>
          )}

          <section className="optimize-comparison-metrics"
            aria-label="Overall score comparison">
            {[
              ['Original CV Score', score(model.originalScore)],
              ['Projected CV Score', score(model.projectedScore)],
              ['Potential Improvement', difference(model.improvement)],
            ].map(([label, value]) => (
              <article className="optimize-cv-panel" key={label}>
                <p>{label}</p>
                <strong>{value}</strong>
              </article>
            ))}
          </section>

          <section className="optimize-cv-panel">
            <h2>Content Comparison</h2>
            <p>
              {model.changes.length} proposed changes.
              {' '}{model.guidanceCount} guidance-only recommendations.
            </p>

            <div className="optimize-suggestion-filters">
              <label className="optimize-settings-field">
                Section
                <select value={filters.section}
                  onChange={event =>
                    updateFilter('section', event.target.value)}>
                  <option value="all">All Sections</option>
                  {sections.map(id => (
                    <option key={id} value={id}>
                      {sectionLabels[id]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="optimize-settings-field">
                Priority
                <select value={filters.priority}
                  onChange={event =>
                    updateFilter('priority', event.target.value)}>
                  <option value="all">All Priorities</option>
                  {Object.entries(optimizationPriorities)
                    .map(([id, label]) => (
                      <option key={id} value={id}>{label}</option>
                    ))}
                </select>
              </label>

              <label className="optimize-settings-field">
                Category
                <select value={filters.category}
                  onChange={event =>
                    updateFilter('category', event.target.value)}>
                  <option value="all">All Categories</option>
                  {categories.map(id => (
                    <option key={id} value={id}>
                      {optimizationCategories[id]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="optimize-settings-field">
                Display
                <select value={showAll ? 'all' : 'single'}
                  onChange={event =>
                    setShowAll(event.target.value === 'all')}>
                  <option value="single">One Change at a Time</option>
                  <option value="all">All Changes</option>
                </select>
              </label>
            </div>

            <label className="optimize-settings-check">
              <input type="checkbox" checked={highlight}
                onChange={event =>
                  setHighlight(event.target.checked)} />
              Highlight Changes
            </label>

            <div className="optimize-cv-actions">
              <button type="button" onClick={() => {
                setFilters(defaults)
                setSelectedId(null)
              }}>
                Clear Filters
              </button>
            </div>

            <p role="status">
              Showing {changes.length} of {model.changes.length}
              {' '}proposed changes
            </p>

            {highlight && (
              <p className="optimize-comparison-legend">
                <del>Removed or replaced text</del>
                <ins>Proposed new text</ins>
              </p>
            )}
          </section>

          {selected ? (
            <>
              {(showAll ? changes : [selected]).map(item => (
                <article className="optimize-cv-panel" key={item.id}>
                  <div className="optimize-suggestion-heading">
                    <h2>{item.title}</h2>
                    <span className="optimize-suggestion-priority"
                      data-priority={item.priority}>
                      {optimizationPriorities[item.priority]} Priority
                    </span>
                  </div>

                  <p>
                    {sectionLabels[item.sectionId]}
                    {' · '}{optimizationCategories[item.categoryId]}
                  </p>

                  <ComparisonText item={item} highlight={highlight} />

                  <h3>Explanation</h3>
                  <p dir="auto">{item.explanation}</p>

                  <h3>Expected Benefit</h3>
                  <p dir="auto">{item.expectedBenefit}</p>

                  <h3>Evidence</h3>
                  <p dir="auto">{item.evidence}</p>
                </article>
              ))}

              {!showAll && (
                <div className="optimize-comparison-navigation
                  optimize-cv-actions">
                  <button type="button"
                    disabled={selectedIndex === 0}
                    onClick={() => move(-1)}>
                    <ChevronLeft size={18} aria-hidden="true" />
                    Previous
                  </button>

                  <span role="status">
                    Change {selectedIndex + 1} of {changes.length}
                  </span>

                  <button type="button"
                    disabled={selectedIndex >= changes.length - 1}
                    onClick={() => move(1)}>
                    Next
                    <ChevronRight size={18} aria-hidden="true" />
                  </button>
                </div>
              )}
            </>
          ) : (
            <section className="optimize-cv-panel optimize-cv-empty">
              <h2>No Comparable Changes</h2>
              <p>
                {model.changes.length
                  ? 'Try changing your filters.'
                  : 'No validated replacement text is available.'}
              </p>
            </section>
          )}

          <ScoreBreakdown model={model} />

          <section className="optimize-cv-panel">
            <h2>Next Steps</h2>
            <p>
              These are proposed changes only.
              Your original CV has not been modified.
            </p>

            <div className="optimize-cv-actions">
              <button type="button"
                onClick={onSuggestions}
                disabled={!onSuggestions}>
                View AI Optimization Suggestions
              </button>

              <button type="button" onClick={onReview}
                disabled={!onReview || !model.changes.length}>
                Review &amp; Apply Changes
              </button>
            </div>

            <p className="optimize-cv-status">
              Review and confirm your selected changes.
            </p>
          </section>
        </>
      )}
    </div>
  )
}
