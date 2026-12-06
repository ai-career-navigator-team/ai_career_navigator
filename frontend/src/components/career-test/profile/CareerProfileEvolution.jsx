import { useEffect, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { careerProfileService } from '../../../services/careerProfile/careerProfileService'
import AssessmentRetake from '../assessment/AssessmentRetake'
import { assessmentHistoryDate } from './assessmentHistoryDate'
import CareerProfileEvolutionChart from './CareerProfileEvolutionChart'
import CareerProfileResultsLink from './CareerProfileResultsLink'
import { ProfileAnalysisText } from './ProfileAnalysisText'
import { qualitativeSections } from './profileAnalysisFields'
import { evolutionPreferences } from './profileResultsNavigation'
import { useVerifiedAssessmentHistory } from './useVerifiedAssessmentHistory'

const formatDate = value => assessmentHistoryDate.format(new Date(value))

function periodStart(latest, months) {
  if (!latest || months === 'all') return -Infinity
  const date = new Date(latest.completedAt)
  const day = date.getUTCDate()
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() - Number(months))
  const lastDay = new Date(date)
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0)
  date.setUTCDate(Math.min(day, lastDay.getUTCDate()))
  date.setUTCHours(0, 0, 0, 0)
  return date.getTime()
}

export default function CareerProfileEvolution({
  workspaceId, service = careerProfileService, demonstration = false, historyView, compareView, retakeRepository, retakeGenerate
}) {
  const { response, reload, revision } = useVerifiedAssessmentHistory(workspaceId, service, demonstration)
  const location = useLocation()
  const navigate = useNavigate()
  const preferences = evolutionPreferences(location.state?.evolution)
  const { period, hidden } = preferences
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState(null)
  const heading = useRef(null)
  const entries = response?.entries ?? []
  const cutoff = periodStart(entries[0], period)
  const selection = entries.filter(entry => Date.parse(entry.completedAt) >= cutoff)
  const requestKey = JSON.stringify(selection.map(({ sessionId, revision, completedAt }) => [sessionId, revision, completedAt]))
  const result = loaded?.key === requestKey && loaded?.attempt === attempt && loaded?.revision === revision ? loaded.result : undefined

  useEffect(() => { heading.current?.focus() }, [])

  useEffect(() => {
    const ids = JSON.parse(requestKey).map(([id]) => id)
    if (!ids.length) return
    const controller = new AbortController()
    const { signal } = controller
    // Defer the read until the first effect survives React development replay.
    queueMicrotask(async () => {
      if (signal.aborted) return
      try {
        const data = await service.evolution(workspaceId, ids, signal)
        if (!signal.aborted) setLoaded({ key: requestKey, attempt, revision, result: data })
      } catch {
        if (!signal.aborted) setLoaded({ key: requestKey, attempt, revision, result: { status: 'failed' } })
      }
    })
    return () => controller.abort()
  }, [requestKey, attempt, revision, service, workspaceId])

  const points = result?.points ?? []
  const authorized = service.isAuthorized(workspaceId) &&
    response?.reason !== 'workspace-unavailable' && result?.reason !== 'workspace-unavailable'
  const updatePreferences = change => navigate(location, {
    replace: true, preventScrollReset: true, flushSync: true, state: { evolution: { ...preferences, ...change } }
  })

  return (
    <section className="career-profile-panel" aria-labelledby="career-profile-title">
      <header className="career-profile-heading">
        <h1 id="career-profile-title" ref={heading} tabIndex={-1}>Profile Evolution</h1>
        <p>Explore how your career profile changes across completed assessments.</p>
      </header>
      <div className="career-profile-comparison-nav">
        <Link className="career-profile-history-link" to={historyView}><ArrowLeft size={17} aria-hidden="true" /> History &amp; Evolution</Link>
        <Link className="career-profile-history-link" to={compareView}>Compare Results</Link>
      </div>
      {!authorized ? <p className="career-profile-status" role="alert">Profile Evolution is unavailable in the current workspace.</p> : (
        <>
          <section className="career-profile-card career-profile-evolution-overview">
            <h2>Profile Evolution Overview</h2>
            {entries.length > 0 && (
              <>
                <label className="career-profile-evolution-period">Assessment period
                  <select value={period} onChange={event => updatePreferences({ period: event.target.value })}>
                    <option value="all">All assessments</option>
                    <option value="3">Last 3 months</option>
                    <option value="6">Last 6 months</option>
                    <option value="12">Last 12 months</option>
                  </select>
                </label>
                <p>Periods end on the latest verified completion date.</p>
              </>
            )}
            {(!response || (selection.length > 0 && !result)) && <p role="status">Loading profile evolution…</p>}
            {response?.status === 'empty' && (
              <><p>No completed assessments yet.</p>
                <Link className="career-test-completion-button" to="/career-test/assessment">Start Assessment</Link>
              </>
            )}
            {response?.status === 'incompatible' && <p>Your completed assessments could not be verified.</p>}
            {response?.status === 'failed' && <p role="alert">Unable to load assessment history. <button type="button" onClick={reload}>Try Again</button></p>}
            {result?.status === 'failed' && <p role="alert">Unable to load profile evolution. <button type="button" onClick={() => setAttempt(value => value + 1)}>Try Again</button></p>}
            {result?.status === 'empty' && <p>No verified assessments remain in this period.</p>}
            {points.length > 0 && (
              <p><strong>{points.length} {points.length === 1 ? 'completed assessment' : 'completed assessments'}</strong>
                {' · '}{formatDate(points[0].completedAt)}
                {points.length > 1 && <> – {formatDate(points.at(-1).completedAt)}</>} (UTC)
              </p>
            )}
            {entries[0] && points.some(point => point.sessionId === entries[0].sessionId) && (!demonstration || retakeRepository) && (
              <AssessmentRetake key={entries[0].sessionId} workspaceId={workspaceId} sessionId={entries[0].sessionId}
                isAuthorized={service.isAuthorized} repository={retakeRepository}
                generateSession={retakeGenerate} demonstration={demonstration} />
            )}
          </section>
          {points.length > 0 && <EvolutionSections points={points} scale={result.scale} compareView={compareView}
            hidden={hidden} onVisibilityChange={next => updatePreferences({ hidden: next })} />}
        </>
      )}
    </section>
  )
}

function EvolutionSections({ points, scale, compareView, hidden, onVisibilityChange }) {
  return (
    <>
      <details className="career-profile-card career-profile-evolution-section" open>
        <summary>RIASEC Evolution Chart</summary>
        <CareerProfileEvolutionChart points={points} scale={scale} hidden={hidden} onVisibilityChange={onVisibilityChange} />
      </details>
      <details className="career-profile-card career-profile-evolution-section" open>
        <summary>Career Profile Timeline</summary>
        <ol className="career-profile-evolution-timeline">
          {points.map(point => {
            const compare = new URLSearchParams(compareView.slice(1))
            compare.set('compare', point.sessionId)
            return (
              <li className="career-profile-card" key={point.sessionId}>
                <h3>Career Assessment</h3>
                <p><time dateTime={point.completedAt}>{formatDate(point.completedAt)}</time> (UTC)</p>
                {point.status !== 'ready' && <p>Profile analysis is unavailable for this assessment.</p>}
                <div className="career-profile-comparison-nav">
                  <CareerProfileResultsLink className="career-profile-history-link" sessionId={point.sessionId} />
                  <Link className="career-profile-history-link" to={`?${compare}`}>Compare Results</Link>
                </div>
              </li>
            )
          })}
        </ol>
      </details>
      {qualitativeSections.map(({ title, section, fields }) => {
        return (
          <details className="career-profile-card career-profile-evolution-section" key={title}>
            <summary>{title} Evolution</summary>
            <ol className="career-profile-evolution-timeline">
              {points.map(point => {
                const data = point.sections?.[section]
                return (
                  <li className="career-profile-card" key={point.sessionId}>
                    <h3><time dateTime={point.completedAt}>{formatDate(point.completedAt)}</time> (UTC)</h3>
                    {data && Object.keys(data).length ? fields.map(([field, label]) => (
                      <div className="career-profile-comparison-field" key={field}>
                        {fields.length > 1 && <h4>{label}</h4>}
                        <ProfileAnalysisText value={data[field]} />
                      </div>
                    )) : <p>Unavailable.</p>}
                  </li>
                )
              })}
            </ol>
          </details>
        )
      })}
    </>
  )
}
