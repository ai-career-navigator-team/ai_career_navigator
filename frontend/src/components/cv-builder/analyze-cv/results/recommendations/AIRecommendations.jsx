import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, Lightbulb } from 'lucide-react'
import { isCVWorkspaceActive } from '../../../../../services/cvWorkspace'
import { findingPriorities } from '../../analysisResultValidation'
import { scoreCategories } from '../../analysisScoreCatalog'
import { recommendationView } from '../../recommendations/recommendationValidation'
import { applyReviewedSuggestion, canApplySuggestion } from '../../recommendations/suggestionWorkingCopy'
import FeedbackEvidence from '../feedback/FeedbackEvidence'
import ReviewSuggestionDialog from './ReviewSuggestionDialog'

const choices = [['all', 'All'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low'], ['saved', 'Saved']]
const uploadNotice = 'Your uploaded document will not be modified. Copy the reviewed suggestion to update your CV manually.'
const protection = 'Your original CV will remain unchanged.'

function RecommendationCard({ record, expanded, onToggle, saved, onSave, onCopy, onReview, labels, related, openFeedback, applied, onPersistentSave }) {
  const id = useId()
  return (
    <article className="analysis-recommendation-card">
      <h3><button className="analysis-recommendation-trigger" type="button" onClick={onToggle}
        aria-expanded={expanded} aria-controls={id}>
        <Lightbulb size={18} aria-hidden="true" />
        <span className="analysis-feedback-label"><span dir="auto">{record.title}</span>
          {(labels || saved || applied) && <small dir="auto">{[labels, saved && 'Saved', applied && 'Applied to working copy'].filter(Boolean).join(' · ')}</small>}
        </span>
        {record.priority && <span className="analysis-feedback-priority" data-priority={record.priority}>
          {findingPriorities[record.priority]} priority</span>}
        <ChevronDown size={17} className="analysis-feedback-chevron" aria-hidden="true" />
      </button></h3>
      <div id={id} className="analysis-recommendation-body" hidden={!expanded}>
        {expanded && <>
          {record.description && <p dir="auto">{record.description}</p>}
          {record.suggested && <div className="analysis-recommendation-comparison">
            {record.original && <div className="analysis-recommendation-before">
              <h4>Before</h4><p dir="auto">{record.original}</p>
            </div>}
            <div className="analysis-recommendation-after"><h4>{record.original ? 'After' : 'Proposed new content'}</h4>
              <p dir="auto">{record.suggested}</p></div>
          </div>}
          <div className="analysis-feedback-recommendation"><h4>Why this improvement?</h4><p dir="auto">{record.explanation}</p></div>
          <FeedbackEvidence evidence={record.evidence} category={scoreCategories.find(item => item.id === record.categoryId)} />
          {related.length > 0 && <div><h4>Related feedback</h4><ul className="analysis-section-related">
            {related.map(finding => <li key={finding.id}><button type="button" dir="auto"
              onClick={() => openFeedback(finding.type, finding.id, true)}>{finding.title}</button></li>)}
          </ul></div>}
          <div className="analysis-recommendation-actions">
            <button className="analyze-cv-button" type="button" onClick={() => onCopy(record.suggested ?? record.explanation)}>
              {record.suggested ? 'Copy' : 'Copy Guidance'}</button>
            {onSave && <button className="analyze-cv-button" type="button" onClick={onSave}>{saved ? 'Unsave Suggestion' : 'Save Suggestion'}</button>}
            {onPersistentSave && <button className="analyze-cv-button" type="button" onClick={onPersistentSave}>Save to Saved Suggestions</button>}
            {record.suggested && onReview && <button className="analyze-cv-button analysis-use-suggestion" type="button" onClick={onReview}>Use Suggestion</button>}
          </div>
        </>}
      </div>
    </article>
  )
}

export default function AIRecommendations({ result, workspaceId, sectionJump, openFeedback, onDirty, priority, setPriority, section, setSection, workingCopy, setWorkingCopy, historical, onSaveSuggestion, resolveApplication }) {
  const id = useId()
  const heading = useRef(null)
  const restore = useRef(null)
  const mounted = useRef(false)
  const [expanded, setExpanded] = useState(new Set())
  const [saved, setSaved] = useState(new Set())
  const currentReview = useRef(null)
  const applying = useRef(false)
  const [reviewSource, setReviewSource] = useState(null)
  const [review, setReview] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [status, setStatus] = useState('')
  const [reviewStatus, setReviewStatus] = useState('')
  const collection = result.recommendations
  const fixture = import.meta.env.DEV && result.provenance === 'demo' ? result.context.syntheticApplication : null
  const records = collection?.records ?? []
  const identities = new Set(records.flatMap(record => record.sectionIds ?? []))
  const sectionLabels = new Map((result.sections?.records ?? []).map(item => [item.sectionId ?? item.id, item.label]))
  const findings = new Map(result.findings?.records?.map(finding => [finding.id, finding]))
  const view = recommendationView(collection, saved, priority, section)
  const notice = result.context.document.source === 'upload' ? uploadNotice : protection

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; onDirty(false) }
  }, [onDirty])
  useEffect(() => { onDirty(dirty || Boolean(workingCopy) || saved.size > 0) }, [dirty, workingCopy, saved, onDirty])
  useEffect(() => {
    if (!sectionJump) return
    heading.current.focus({ preventScroll: true })
    heading.current.scrollIntoView({ block: 'start',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }, [sectionJump])

  const labels = record => record.sectionIds?.map(key => sectionLabels.get(key)).join(' · ')
  function toggle(update, key) {
    update(previous => {
      const next = new Set(previous)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }
  function clearFilters() { setPriority('all'); setSection('') }

  async function copy(text, feedback = setStatus) {
    feedback('')
    try {
      await navigator.clipboard.writeText(text)
      if (mounted.current && isCVWorkspaceActive(workspaceId)) feedback('Copied to clipboard.')
    } catch {
      if (mounted.current && isCVWorkspaceActive(workspaceId)) feedback('Unable to copy. You can select and copy the text manually.')
    }
  }

  const closeReview = useCallback(() => {
    currentReview.current = null
    setReview(null)
    setReviewSource(null)
    setDirty(false)
    requestAnimationFrame(() => restore.current?.focus())
  }, [])

  async function persist(record, edited, feedback = setStatus) {
    try {
      await onSaveSuggestion(record.id, edited)
      if (mounted.current && isCVWorkspaceActive(workspaceId)) feedback('Suggestion added to Saved Suggestions.')
    } catch { if (mounted.current) feedback('Unable to save this suggestion. Try again.') }
  }

  function applicationOptions(record, replacement, resolved = fixture ?? reviewSource) {
    return { ...resolved, state: workingCopy, recommendation: record, replacement, attemptId: result.operationId,
      workspaceId, authorized: isCVWorkspaceActive }
  }

  function openReview(event, record) {
    restore.current = event.currentTarget
    const token = {}
    currentReview.current = token
    setReviewStatus('')
    setReview(record)
    if (resolveApplication && record.target) {
      resolveApplication().then(resolved => {
        if (mounted.current && currentReview.current === token && isCVWorkspaceActive(workspaceId)) setReviewSource(resolved)
      }).catch(() => {})
    }
  }

  async function apply(text, confirmed) {
    if (applying.current || !review || !confirmed || (!fixture && !resolveApplication)) return
    applying.current = true
    const token = currentReview.current
    try {
      const resolved = fixture ?? await resolveApplication()
      if (!mounted.current || currentReview.current !== token) return
      const next = applyReviewedSuggestion({ ...applicationOptions(review, text, resolved), confirmed })
      if (!next) throw new Error()
      setWorkingCopy(next)
      setStatus('Suggestion applied to working copy.')
      closeReview()
    } catch {
      if (mounted.current && currentReview.current === token) {
        setReviewStatus('Unable to apply suggestion. The suggestion no longer matches the editable document or cannot be safely applied.')
      }
    } finally { applying.current = false }
  }

  let empty
  if (!collection || collection.status === 'unavailable') {
    empty = ['Recommendations unavailable', 'Recommendations are not available for this evaluation.']
  } else if (!records.length && collection.status === 'complete') {
    empty = ['No recommendations available', 'No recommendations were identified in the completed evaluation.']
  } else if (!view.visible.length && priority === 'saved' && !view.saved) {
    empty = ['No saved recommendations yet', 'Save recommendations to review them later during this analysis.']
  } else if (!view.visible.length && (priority !== 'all' || section)) {
    empty = ['No matching recommendations', 'Try changing or clearing your filters.']
  }

  return (
    <section className="analysis-recommendations" aria-labelledby={id}>
      <h2 id={id} ref={heading} tabIndex={-1}>AI Recommendations</h2>
      <p>Turn personalized insights into actionable CV improvements.</p>
      {fixture && <p className="analysis-results-notice"><strong>Isolated synthetic working-copy demo</strong>Application changes only the synthetic CV in memory.</p>}
      {collection?.status === 'incomplete' && <div className="analysis-feedback-message"><h3>Partial recommendations available</h3>
        <p>{records.length ? 'Some recommendations are available, but the evaluation is incomplete.' :
          'Recommendation coverage is incomplete.'}</p></div>}
      <dl className="analysis-section-metrics">
        {[['Recommendations', view.total], ['High Priority', view.high], ['Saved', view.saved]].map(([label, count]) =>
          <div key={label}><dt>{label}</dt><dd>{count ?? 'Count unavailable'}</dd></div>)}
      </dl>
      {!historical && <p>Bookmarks are temporary. Save to Saved Suggestions keeps an independent copy when available.</p>}
      {records.length > 0 && <>
        <div className="analysis-recommendation-filters">
          <div role="group" aria-label="Filter recommendations">
            {choices.filter(([key]) => !historical || key !== 'saved').map(([key, label]) => <button type="button" className="analyze-cv-button" key={key}
              aria-pressed={priority === key} onClick={() => setPriority(key)}>{label}</button>)}
          </div>
          <label> Section <select value={section} onChange={event => setSection(event.target.value)}>
            <option value="">All sections</option>
            {[...sectionLabels].filter(([key]) => identities.has(key)).map(([key, label]) =>
              <option key={key} value={key}>{label}</option>)}
          </select></label>
          <button type="button" className="analyze-cv-button" disabled={priority === 'all' && !section} onClick={clearFilters}>Clear Filters</button>
        </div>
        <p role="status">Showing {view.visible.length} of {records.length} available recommendations</p>
      </>}
      {empty && <div className="analysis-feedback-message"><h3>{empty[0]}</h3><p>{empty[1]}</p></div>}
      <p role="status" className="analysis-recommendation-status">{status}</p>
      {view.visible.map(record => <RecommendationCard key={record.id} record={record} labels={labels(record)}
        saved={saved.has(record.id)} expanded={expanded.has(record.id)} applied={workingCopy?.applied.has(record.id)}
        onToggle={() => toggle(setExpanded, record.id)} openFeedback={openFeedback}
        related={(record.findingIds ?? []).map(key => findings.get(key))}
        onCopy={copy} onReview={historical ? undefined : event => openReview(event, record)}
        onPersistentSave={onSaveSuggestion ? () => persist(record) : undefined}
        onSave={historical ? undefined : () => { toggle(setSaved, record.id); setStatus(saved.has(record.id) ? 'Suggestion removed from Saved.' : 'Suggestion saved for this analysis.') }} />)}
      {review && <ReviewSuggestionDialog record={review} sections={labels(review)} notice={notice}
        onClose={closeReview} onDirty={setDirty} onCopy={text => copy(text, setReviewStatus)} status={reviewStatus}
        application={Boolean(fixture || resolveApplication)} eligible={Boolean((fixture || reviewSource) && canApplySuggestion(applicationOptions(review, review.suggested)))}
        simulated={Boolean(fixture)}
        onApply={apply} onSave={onSaveSuggestion ? text => persist(review, text, setReviewStatus) : undefined} />}
    </section>
  )
}
