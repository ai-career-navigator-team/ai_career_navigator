import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, GitCompareArrows } from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { careerProfileService } from '../../../services/careerProfile/careerProfileService'
import { assessmentHistoryDate } from './assessmentHistoryDate'
import CareerProfileComparisonResults from './CareerProfileComparisonResults'
import CareerProfileResultsLink from './CareerProfileResultsLink'
import { comparisonPreferences } from './profileResultsNavigation'
import { useVerifiedAssessmentHistory } from './useVerifiedAssessmentHistory'

const recordRef = ({ sessionId, completedAt, revision, schemaVersion, frameworkVersion, questionSetVersion }) =>
  [sessionId, completedAt, revision, schemaVersion, frameworkVersion, questionSetVersion]

function ViewAssessmentResults({ name, id }) {
  return <CareerProfileResultsLink className="career-profile-history-link" sessionId={id}>View Results for Assessment {name}</CareerProfileResultsLink>
}

function AssessmentSelector({ name, value, entries, onChange, selectRef, showResultsLink }) {
  const dateCounts = new Map()
  for (const entry of entries) {
    const date = assessmentHistoryDate.format(new Date(entry.completedAt))
    dateCounts.set(date, (dateCounts.get(date) ?? 0) + 1)
  }
  return (
    <div>
      <label>
        <span>Assessment {name}</span>
        <select ref={selectRef} value={value} onChange={event => onChange(event.target.value)}>
          <option value="">Select an assessment</option>
          {entries.map((entry, index) => {
            const date = assessmentHistoryDate.format(new Date(entry.completedAt))
            return <option key={entry.sessionId} value={entry.sessionId}>
              {date} (UTC){dateCounts.get(date) > 1 ? ` · Assessment ${index + 1}` : ''}
            </option>
          })}
        </select>
      </label>
      {value && showResultsLink && <ViewAssessmentResults name={name} id={value} />}
    </div>
  )
}

export default function CareerProfileCompare({
  workspaceId, service = careerProfileService, demonstration = false, initialId, historyView, assessmentsView
}) {
  const { response, reload, revision } = useVerifiedAssessmentHistory(workspaceId, service, demonstration)
  const [query, setQuery] = useSearchParams()
  const { state } = useLocation()
  const choices = comparisonPreferences(state?.comparison, initialId)
  const { left: leftId, right: rightId, submitted } = choices
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState(null)
  const heading = useRef(null)
  const selector = useRef(null)

  const entries = response?.entries ?? []
  const left = entries.find(entry => entry.sessionId === leftId)
  const right = entries.find(entry => entry.sessionId === rightId)
  const same = left && right && leftId === rightId
  const enough = entries.length >= 2
  const authorized = service.isAuthorized(workspaceId) && response?.reason !== 'workspace-unavailable'
  const requestKey = authorized && submitted && left && right && !same
    ? JSON.stringify([recordRef(left), recordRef(right)]) : null
  const result = requestKey && loaded?.key === requestKey && loaded.attempt === attempt && loaded.revision === revision ? loaded.result : undefined
  const pending = requestKey && !result
  const showResultsLinks = !pending && !['missing-record', 'storage-failure'].includes(result?.reason)

  useEffect(() => { heading.current?.focus() }, [])

  useEffect(() => {
    if (!requestKey) return
    const controller = new AbortController()
    const { signal } = controller
    const [[firstId], [secondId]] = JSON.parse(requestKey)
    queueMicrotask(async () => {
      if (signal.aborted) return
      try {
        const comparison = await service.compare(workspaceId, firstId, secondId, signal)
        if (signal.aborted) return
        setLoaded({ key: requestKey, attempt, revision, result: comparison })
      } catch {
        if (!signal.aborted) setLoaded({ key: requestKey, attempt, revision, result: { status: 'failed' } })
      }
    })
    return () => controller.abort()
  }, [requestKey, attempt, revision, service, workspaceId])

  function update(next, target = query) {
    setAttempt(value => value + 1)
    setQuery(target, { replace: true, preventScrollReset: true, flushSync: true, state: { comparison: next } })
  }

  function clear() {
    const target = new URLSearchParams(query)
    target.delete('compare')
    target.set('view', 'compare')
    update({ left: '', right: '', submitted: false }, target)
    selector.current?.focus()
  }

  function compare(event) {
    event.preventDefault()
    if (!left || !right || same || pending || !service.isAuthorized(workspaceId)) return
    update({ left: leftId, right: rightId, submitted: true })
  }

  const missingSelection = response?.entries && Boolean((leftId && !left) || (rightId && !right))

  return (
    <section className="career-profile-panel" aria-labelledby="career-profile-title">
      <header className="career-profile-heading">
        <h1 id="career-profile-title" ref={heading} tabIndex={-1}>Compare Results</h1>
        <p>Compare the results of two completed career assessments.</p>
      </header>
      <div className="career-profile-comparison-nav">
        <Link className="career-profile-history-link" to={historyView}><ArrowLeft size={17} aria-hidden="true" /> History &amp; Evolution</Link>
        <Link className="career-profile-history-link" to={assessmentsView}>Assessment History</Link>
      </div>
      {authorized && result?.reason !== 'workspace-unavailable' ? (
        <>
          {!response && <p className="career-profile-status" role="status">Loading assessments…</p>}
          {response?.status === 'failed' && (
            <div className="career-profile-status" role="alert">
              <p>Your completed assessments could not be read.</p>
              <button type="button" onClick={reload}>Try Again</button>
            </div>
          )}
          {response?.status === 'incompatible' && <p className="career-profile-status">Your completed assessments could not be verified.</p>}
          {response?.entries && !enough && <p className="career-profile-status">You need two completed assessments to compare results.</p>}
          {missingSelection && <p className="career-profile-status" role="status">A selected assessment is no longer available.</p>}
          {!enough && left && <ViewAssessmentResults name="A" id={left.sessionId} />}
          {!enough && right && <ViewAssessmentResults name="B" id={right.sessionId} />}
          {enough && (
            <form className="career-profile-card career-profile-compare-form" onSubmit={compare}>
              <div className="career-profile-comparison-columns">
                <AssessmentSelector name="A" selectRef={selector} value={left?.sessionId ?? ''} entries={entries} showResultsLink={showResultsLinks}
                  onChange={id => update({ left: id, right: right?.sessionId ?? '', submitted: false })} />
                <AssessmentSelector name="B" value={right?.sessionId ?? ''} entries={entries} showResultsLink={showResultsLinks}
                  onChange={id => update({ left: left?.sessionId ?? '', right: id, submitted: false })} />
              </div>
              {same && <p className="career-profile-status" role="status">Choose two different assessments.</p>}
              <div className="career-profile-comparison-actions">
                <button className="career-test-completion-button" type="submit" disabled={!left || !right || same || pending}>
                  <GitCompareArrows size={17} aria-hidden="true" /> {result?.status === 'failed' ? 'Try Again' : 'Compare Assessments'}
                </button>
                <button className="career-test-completion-button career-profile-secondary" type="button"
                  disabled={!leftId && !rightId} onClick={clear}>Clear Comparison</button>
              </div>
            </form>
          )}
          {pending && <p className="career-profile-status" role="status">Comparing assessments…</p>}
          {result?.status === 'failed' && <p className="career-profile-status" role="alert">
            {result.reason === 'missing-record'
              ? 'A selected assessment is no longer available.'
              : 'Unable to compare these assessments. Try again.'}
          </p>}
          {result?.left && result.right && <CareerProfileComparisonResults comparison={result} entries={[left, right]} />}
        </>
      ) : <p className="career-profile-status" role="alert">Comparison is unavailable in the current workspace.</p>}
    </section>
  )
}
