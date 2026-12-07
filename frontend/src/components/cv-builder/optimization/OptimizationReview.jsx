import { useEffect, useRef, useState } from 'react'
import OptimizedCVEditor from './OptimizedCVEditor.jsx'
import { ArrowLeft, ClipboardCheck } from 'lucide-react'
import { sectionLabels } from './optimizationSuggestionsModel.js'
import {
  optimizationCategories,
  optimizationPriorities,
} from './optimizationResultValidation.js'
import {
  getReviewItems,
  getReviewCounts,
  validReplacement,
  applyReview,
} from './optimizationReviewModel.js'

export default function OptimizationReview({
  result,
  context,
  source,
  onBack,
}) {
  const [editing, setEditing] = useState(false)
  const heading = useRef(null)
  const [decisions, setDecisions] = useState(() => new Map())
  const [edits, setEdits] = useState(() => new Map())
  const [filter, setFilter] = useState('all')
  const [confirming, setConfirming] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [outcome, setOutcome] = useState(null)

  useEffect(() => {
    heading.current?.focus()
  }, [])

  const items = getReviewItems(result, context)
  const counts = getReviewCounts(items ?? [], decisions)
  const locked = confirming || outcome?.ok === true

  const eligible = (items ?? []).filter(
    item => item.status === 'proposed'
  )

  const accepted = eligible.filter(
    item => decisions.get(item.id)?.status === 'accepted'
  )

  function decide(item, status) {
    if (locked) return

    const text = edits.get(item.id) ?? item.suggested

    if (status === 'accepted' &&
        !validReplacement(text, item.original)) return

    setDecisions(previous => {
      const next = new Map(previous)

      if (status === 'pending') next.delete(item.id)
      else next.set(item.id, { status, text })

      return next
    })

    setOutcome(null)
  }

  function edit(item, text) {
    if (locked) return

    setEdits(previous => new Map(previous).set(item.id, text))

    setDecisions(previous => {
      const next = new Map(previous)
      next.delete(item.id)
      return next
    })

    setOutcome(null)
  }

  function bulk(status) {
    if (locked) return

    const next = new Map()

    for (const item of eligible) {
      const text = edits.get(item.id) ?? item.suggested

      if (status === 'accepted' &&
          !validReplacement(text, item.original)) continue

      next.set(item.id, { status, text })
    }

    setDecisions(next)
    setOutcome(null)
  }

  function apply() {
    if (!confirming || !confirmed || outcome?.ok) return

    setOutcome(
      applyReview(result, context, source, decisions, true)
    )

    setConfirming(false)
    setConfirmed(false)
  }

  const visible = (items ?? []).filter(item =>
    filter === 'all' ||
    (item.status === 'guidance'
      ? 'guidance'
      : decisions.get(item.id)?.status ?? 'pending') === filter
  )

  if (editing && outcome?.ok) {
    return <OptimizedCVEditor
      original={source.sections}
      optimized={outcome.workingCopy.sections}
      onBack={() => setEditing(false)}
    />
  }

  return (
    <div className="optimize-cv optimize-review">
      <button
        type="button"
        className="cv-builder-back-button optimize-cv-back"
        disabled={!onBack}
        onClick={() => {
          if ((!decisions.size && !edits.size && !outcome?.ok) ||
              window.confirm(
                'Leave this review? Unsaved review changes will be lost.'
              )) {
            onBack?.()
          }
        }}
      >
        <ArrowLeft size={18} aria-hidden="true" />
        Back to Comparison
      </button>

      <section className="optimize-cv-hero">
        <div className="optimize-cv-icon">
          <ClipboardCheck size={24} aria-hidden="true" />
        </div>

        <h1 ref={heading} tabIndex={-1}>
          Review &amp; Apply Changes
        </h1>

        <p>
          Accept, reject or edit each proposed improvement
          before creating an optimized working copy.
        </p>

        <p className="optimize-result-notice">
          Development preview. Only a temporary sample working copy
          can be created. Your original CV is never modified.
        </p>
      </section>

      {!items ? (
        <section className="optimize-cv-panel" role="status">
          <h2>Review Unavailable</h2>
          <p>No validated optimization results are available.</p>
        </section>
      ) : (
        <>
          {result.status === 'partial' && (
            <p className="optimize-result-notice">
              Partial results — some recommendations are unavailable.
            </p>
          )}

          <section
            className="optimize-result-summary-grid"
            aria-label="Review summary"
            aria-live="polite"
          >
            {Object.entries(counts).map(([label, count]) => (
              <article key={label}>
                <strong>{count}</strong>
                <p className="optimize-review-label">{label}</p>
              </article>
            ))}
          </section>

          <section className="optimize-cv-panel">
            <h2>Review Suggestions</h2>

            <p>
              Review the proposed wording and verify its accuracy.
              Only accepted suggestions will be applied.
            </p>

            <div className="optimize-cv-actions">
              <button
                type="button"
                disabled={locked || !eligible.length}
                onClick={() => bulk('accepted')}
              >
                Accept All
              </button>

              <button
                type="button"
                disabled={locked || !eligible.length}
                onClick={() => bulk('rejected')}
              >
                Reject All
              </button>

              <button
                type="button"
                disabled={locked}
                onClick={() => {
                  setDecisions(new Map())
                  setEdits(new Map())
                  setOutcome(null)
                }}
              >
                Reset Review
              </button>
            </div>

            <label className="optimize-settings-field">
              Filter by decision

              <select
                value={filter}
                onChange={event => setFilter(event.target.value)}
              >
                <option value="all">All Suggestions</option>
                <option value="pending">Pending</option>
                <option value="accepted">Accepted</option>
                <option value="rejected">Rejected</option>
                <option value="guidance">Guidance Only</option>
              </select>
            </label>

            <p role="status">
              Showing {visible.length} of {items.length} suggestions
            </p>
          </section>

          {!visible.length && (
            <section className="optimize-cv-panel" role="status">
              <h2>No Matching Suggestions</h2>
              <p>Try selecting another review filter.</p>
            </section>
          )}

          {visible.map(item => {
            const text = edits.get(item.id) ?? item.suggested
            const status = decisions.get(item.id)?.status ?? 'pending'

            return (
              <article className="optimize-cv-panel" key={item.id}>
                <h2>{item.title}</h2>

                <div className="optimize-result-tags">
                  <span>{sectionLabels[item.sectionId]}</span>

                  {item.categoryId && (
                    <span>{optimizationCategories[item.categoryId]}</span>
                  )}

                  <span>
                    {optimizationPriorities[item.priority]} Priority
                  </span>

                  <span className="optimize-review-label">
                    {item.status === 'guidance'
                      ? 'Guidance only'
                      : status}
                  </span>
                </div>

                <p>{item.explanation}</p>

                {item.status === 'proposed' ? (
                  <>
                    <div className="optimize-comparison-columns">
                      <section className="optimize-comparison-content">
                        <h3>Original Content</h3>
                        <p dir="auto">{item.original}</p>
                      </section>

                      <section className="optimize-comparison-content">
                        <label className="optimize-settings-field">
                          Edit Suggestion

                          <textarea
                            rows={5}
                            maxLength={10000}
                            dir="auto"
                            value={text}
                            disabled={locked}
                            onChange={event =>
                              edit(item, event.target.value)}
                          />
                        </label>
                      </section>
                    </div>

                    {!validReplacement(text, item.original) && (
                      <p role="status">
                        Enter valid replacement text different
                        from the original.
                      </p>
                    )}

                    <div className="optimize-cv-actions">
                      <button
                        type="button"
                        aria-pressed={status === 'accepted'}
                        disabled={
                          locked ||
                          !validReplacement(text, item.original)
                        }
                        onClick={() => decide(item, 'accepted')}
                      >
                        Accept Suggestion
                      </button>

                      <button
                        type="button"
                        aria-pressed={status === 'rejected'}
                        disabled={locked}
                        onClick={() => decide(item, 'rejected')}
                      >
                        Reject Suggestion
                      </button>

                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => decide(item, 'pending')}
                      >
                        Reset Decision
                      </button>

                      <button
                        type="button"
                        disabled={locked || text === item.suggested}
                        onClick={() => edit(item, item.suggested)}
                      >
                        Restore Suggested Text
                      </button>
                    </div>
                  </>
                ) : (
                  <p>
                    This recommendation has no validated replacement text.
                  </p>
                )}

                <div className="optimize-result-evidence">
                  <h3>Evidence</h3>
                  <p>{item.evidence}</p>
                </div>

                {item.expectedBenefit && (
                  <>
                    <h3>Expected Benefit</h3>
                    <p>{item.expectedBenefit}</p>
                  </>
                )}
              </article>
            )
          })}

          <section className="optimize-cv-panel">
            <h2>Application Summary</h2>

            <p>
              {counts.accepted} accepted ·
              {' '}{counts.rejected} rejected ·
              {' '}{counts.pending} pending
            </p>

            {accepted.map(item => (
              <div className="optimize-comparison-content" key={item.id}>
                <h3>{sectionLabels[item.sectionId]}</h3>
                <p dir="auto">{decisions.get(item.id).text}</p>
              </div>
            ))}

            <div className="optimize-cv-actions">
              <button
                type="button"
                disabled={
                  locked ||
                  !counts.accepted ||
                  counts.pending > 0
                }
                onClick={() => {
                  setConfirmed(false)
                  setConfirming(true)
                }}
              >
                Review &amp; Confirm
              </button>
            </div>

            {counts.pending > 0 && (
              <p>Complete all pending decisions before applying changes.</p>
            )}

            {confirming && (
              <section className="optimize-comparison-content">
                <h3>Confirm Application</h3>

                <p>
                  Apply {counts.accepted} accepted changes
                  to a temporary sample copy?
                </p>

                <label className="optimize-settings-check">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={event =>
                      setConfirmed(event.target.checked)}
                  />
                  I have reviewed the changes for accuracy.
                </label>

                <div className="optimize-cv-actions">
                  <button
                    type="button"
                    disabled={!confirmed}
                    onClick={apply}
                  >
                    Apply Changes
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setConfirming(false)
                      setConfirmed(false)
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </section>
            )}

            {outcome && (
              <div role="status" aria-live="polite">
                {outcome.ok
                  ? `${outcome.appliedCount} changes applied to the temporary sample copy.`
                  : outcome.error}
              </div>
            )}
          </section>

          {outcome?.ok && (
            <section className="optimize-cv-panel">
              <h2>Optimized Working Copy</h2>

              {Object.entries(outcome.workingCopy.sections)
                .map(([id, text]) => (
                  <article
                    className="optimize-comparison-content"
                    key={id}
                  >
                    <h3>{sectionLabels[id] ?? id}</h3>
                    <p dir="auto">{text}</p>
                  </article>
                ))}

              <p>No personal CV was modified or saved.</p>

              <div className="optimize-cv-actions">
                <button
                  type="button"
                  onClick={() => setOutcome(null)}
                >
                  Return to Review
                </button>

                <button type="button" onClick={() => setEditing(true)}>
                  Edit Optimized CV
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
