import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, GitCompareArrows } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { careerProfileService } from '../../../services/careerProfile/careerProfileService'
import { assessmentHistoryDate } from './assessmentHistoryDate'
import CareerProfileComparisonResults from './CareerProfileComparisonResults'
import { useVerifiedAssessmentHistory } from './useVerifiedAssessmentHistory'

const sameRecord = (entry, original) => entry?.sessionId === original.sessionId &&
  entry.completedAt === original.completedAt && entry.revision === original.revision

function AssessmentSelector({ name, value, entries, onChange, selectRef }) {
  const dateCounts = new Map()
  for (const entry of entries) {
    const date = assessmentHistoryDate.format(new Date(entry.completedAt))
    dateCounts.set(date, (dateCounts.get(date) ?? 0) + 1)
  }
  return (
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
  )
}

export default function CareerProfileCompare({
  workspaceId, service = careerProfileService, demonstration = false, initialId, historyView, assessmentsView
}) {
  const { response, reload } = useVerifiedAssessmentHistory(workspaceId, service, demonstration)
  const [query, setQuery] = useSearchParams()
  const [leftId, chooseLeft] = useState(initialId ?? '')
  const [rightId, chooseRight] = useState('')
  const [request, setRequest] = useState(null)
  const operation = useRef(null)
  const heading = useRef(null)
  const selector = useRef(null)

  const entries = response?.entries ?? []
  const left = entries.find(entry => entry.sessionId === leftId)
  const right = entries.find(entry => entry.sessionId === rightId)
  const same = left && right && leftId === rightId
  const enough = entries.length >= 2
  const valid = request && enough && sameRecord(left, request.entries[0]) && sameRecord(right, request.entries[1])
  const result = valid ? request.result : undefined
  const pending = valid && !result
  const authorized = service.isAuthorized(workspaceId)

  useEffect(() => {
    heading.current?.focus()
    return () => operation.current?.abort()
  }, [])

  useEffect(() => {
    if (!valid) operation.current?.abort()
  }, [valid])

  function reset() {
    operation.current?.abort()
    operation.current = null
    setRequest(null)
  }

  function clear() {
    reset()
    chooseLeft('')
    chooseRight('')
    if (query.has('compare')) {
      const target = new URLSearchParams(query)
      target.delete('compare')
      target.set('view', 'compare')
      setQuery(target, { replace: true })
    }
    selector.current?.focus()
  }

  async function compare(event) {
    event.preventDefault()
    if (!left || !right || same || operation.current || !service.isAuthorized(workspaceId)) return
    operation.current?.abort()
    const controller = new AbortController()
    operation.current = controller
    const pair = [left, right]
    setRequest({ entries: pair })
    try {
      const comparison = await service.compare(workspaceId, leftId, rightId, controller.signal)
      if (controller.signal.aborted || operation.current !== controller) return
      setRequest({ entries: pair, result: comparison })
      if (comparison.reason === 'missing-record') reload()
    } catch {
      if (!controller.signal.aborted) setRequest({ entries: pair, result: { status: 'failed' } })
    } finally {
      if (operation.current === controller) operation.current = null
    }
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
      {authorized ? (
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
          {enough && (
            <form className="career-profile-card career-profile-compare-form" onSubmit={compare}>
              <div className="career-profile-comparison-columns">
                <AssessmentSelector name="A" selectRef={selector} value={left?.sessionId ?? ''} entries={entries}
                  onChange={id => { reset(); chooseLeft(id) }} />
                <AssessmentSelector name="B" value={right?.sessionId ?? ''} entries={entries}
                  onChange={id => { reset(); chooseRight(id) }} />
              </div>
              {same && <p className="career-profile-status" role="status">Choose two different assessments.</p>}
              <div className="career-profile-comparison-actions">
                <button className="career-test-completion-button" type="submit" disabled={!left || !right || same || pending}>
                  <GitCompareArrows size={17} aria-hidden="true" /> Compare Assessments
                </button>
                <button className="career-test-completion-button career-profile-secondary" type="button"
                  disabled={!leftId && !rightId && !request} onClick={clear}>Clear Comparison</button>
              </div>
            </form>
          )}
          {pending && <p className="career-profile-status" role="status">Comparing assessments…</p>}
          {result?.status === 'failed' && <p className="career-profile-status" role="alert">
            {result.reason === 'missing-record'
              ? 'A selected assessment is no longer available.'
              : 'Unable to compare these assessments. Try again.'}
          </p>}
          {result?.left && result.right && <CareerProfileComparisonResults comparison={result} entries={request.entries} />}
        </>
      ) : <p className="career-profile-status" role="alert">Comparison is unavailable in the current workspace.</p>}
    </section>
  )
}
