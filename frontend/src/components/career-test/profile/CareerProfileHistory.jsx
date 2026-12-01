import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { assessmentResultsPath } from '../assessment/assessmentResultsRoute'
import { latestProfileEvolutionIds } from '../../../services/careerProfile/careerProfileComparison'
import { riasecDimensions } from '../../../services/careerProfile/riasecPresentation'

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' })
const emptyEntries = []

function profilePath(sessionId) {
  return `/career-test/profile?${new URLSearchParams({ assessment: sessionId })}`
}

function completedAtLabel(completedAt) {
  return dateFormat.format(new Date(completedAt))
}

function scoreLabel(profile, dimension) {
  const score = profile?.sections?.riasecProfile?.scores?.[dimension]
  return Number.isFinite(score) ? 'Incompatible' : 'Missing'
}

function comparisonScore(profile, dimension, scale) {
  const score = profile?.sections?.riasecProfile?.scores?.[dimension]
  return Number.isFinite(score) && score >= scale.min && score <= scale.max
    ? { value: score }
    : { label: scoreLabel(profile, dimension) }
}

function ComparisonMessage({ comparison }) {
  if (!comparison) return null
  if (comparison.status === 'loading') return <p role="status">Comparing assessments…</p>
  if (comparison.status === 'failed') {
    if (comparison.reason === 'workspace-unavailable') {
      return <p role="status">Comparison is unavailable in the active workspace.</p>
    }
    return <p role="alert">Comparison could not be loaded. Try again.</p>
  }
  if (comparison.status === 'comparable') return null

  const reasons = {
    'same-assessment': 'Choose two different assessments to compare.',
    'analysis-unavailable': 'One or both assessment results are unavailable or could not be verified.',
    incompatible: 'These assessments use unverified or incompatible RIASEC scales, methodologies, or versions.',
    'no-shared-scores': 'The assessments use a compatible scale, but have no RIASEC dimensions with scores in both results.',
    'workspace-unavailable': 'Comparison is unavailable in the active workspace.'
  }
  return <p role="status">{reasons[comparison.status] ?? 'These assessment results cannot be compared.'}</p>
}

function ComparisonTable({ comparison }) {
  if (comparison?.status !== 'comparable') return null
  const scores = new Map(comparison.scores.map(score => [score.id, score]))
  const unit = comparison.scale.unit

  return (
    <>
      <p className="career-profile-history-note">
        Scores use the verified {unit} scale ({comparison.scale.min}–{comparison.scale.max}).
      </p>
      <div className="career-profile-table-scroll" role="region" aria-label="RIASEC comparison results" tabIndex={0}>
        <table className="career-profile-history-table career-profile-comparison-table">
          <thead>
            <tr>
              <th scope="col">RIASEC dimension</th>
              <th scope="col">Earlier score</th>
              <th scope="col">Later score</th>
              <th scope="col">Difference</th>
            </tr>
          </thead>
          <tbody>
            {riasecDimensions.map(({ id, label }) => {
              const score = scores.get(id)
              const earlierScore = comparisonScore(comparison.left.profile, id, comparison.scale)
              const laterScore = comparisonScore(comparison.right.profile, id, comparison.scale)
              return (
                <tr key={id}>
                  <th scope="row">{label}</th>
                  <td>{earlierScore.value !== undefined
                    ? <bdi>{earlierScore.value} {unit}</bdi>
                    : <span>{earlierScore.label}</span>}</td>
                  <td>{laterScore.value !== undefined
                    ? <bdi>{laterScore.value} {unit}</bdi>
                    : <span>{laterScore.label}</span>}</td>
                  <td>{score ? <bdi>{score.after - score.before > 0 ? '+' : ''}{score.after - score.before} {unit}</bdi> : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

function EvolutionScore({ point, dimension, label, unit }) {
  if (point.status !== 'ready') {
    return <span aria-label={`${label}: analysis unavailable`}>Unavailable</span>
  }
  const score = point.scores[dimension]
  if (score !== null && score !== undefined) return <bdi>{score}{unit ? ` ${unit}` : ''}</bdi>
  const reason = scoreLabel({ sections: point.sections }, dimension)
  return <span aria-label={`${label}: ${reason.toLowerCase()} score`}>{reason}</span>
}

function evolutionStatus(status) {
  if (status === 'ready') return 'Ready'
  if (status === 'incompatible-record') return 'Incompatible'
  if (status === 'invalid-analysis') return 'Unverified results'
  return 'Results unavailable'
}

function EvolutionTable({ evolution }) {
  if (!evolution) return null
  if (evolution.status === 'loading') return <p role="status">Preparing profile evolution…</p>
  if (evolution.status === 'failed') {
    return <p role="alert">{evolution.reason === 'workspace-unavailable'
      ? 'Profile evolution is unavailable in the active workspace.'
      : 'Profile evolution could not be loaded. Try again.'}</p>
  }
  if (!evolution.points?.length) return <p>No completed assessments are available for profile evolution.</p>

  return (
    <>
      <p className="career-profile-history-note">
        Showing up to the 10 most recent completed assessments, from oldest to newest. Missing and incompatible scores stay visible.
        {evolution.scale && ` Verified scale: ${evolution.scale.min}–${evolution.scale.max} ${evolution.scale.unit}.`}
      </p>
      <div className="career-profile-table-scroll" role="region" aria-label="Profile evolution by RIASEC dimension" tabIndex={0}>
        <table className="career-profile-history-table career-profile-evolution-table">
          <thead>
            <tr>
              <th scope="col">Assessment date (UTC)</th>
              <th scope="col">Results</th>
              {riasecDimensions.map(({ id, label }) => <th scope="col" key={id}>{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {evolution.points.map(point => (
              <tr key={point.sessionId}>
                <th scope="row">{completedAtLabel(point.completedAt)}</th>
                <td>{evolutionStatus(point.status)}</td>
                {riasecDimensions.map(({ id, label }) => (
                  <td key={id}>
                    <EvolutionScore point={point} dimension={id} label={label} unit={evolution.scale?.unit} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export default function CareerProfileHistory({ workspaceId, service, response, signal }) {
  const listing = response?.history ?? (Array.isArray(response?.entries) ? response : null)
  const entries = listing?.entries ?? emptyEntries
  const latestIds = useMemo(() => latestProfileEvolutionIds(entries), [entries])
  const [selection, setSelection] = useState({ earlierId: '', laterId: '' })
  const [comparisonState, setComparisonState] = useState(null)
  const [evolutionState, setEvolutionState] = useState(null)
  const [comparisonAttempt, setComparisonAttempt] = useState(0)
  const [evolutionAttempt, setEvolutionAttempt] = useState(0)
  const entryIds = useMemo(() => new Set(entries.map(({ sessionId }) => sessionId)), [entries])
  const earlierId = entryIds.has(selection.earlierId) ? selection.earlierId : entries[1]?.sessionId ?? ''
  const laterId = entryIds.has(selection.laterId) ? selection.laterId : entries[0]?.sessionId ?? ''
  const comparisonKey = JSON.stringify([earlierId, laterId, comparisonAttempt])
  const evolutionKey = JSON.stringify([workspaceId, latestIds, evolutionAttempt])
  const hasComparisonPair = entryIds.has(earlierId) && entryIds.has(laterId) && earlierId !== laterId
  const comparison = hasComparisonPair
    ? comparisonState?.key === comparisonKey ? comparisonState.result : { status: 'loading' }
    : null
  const evolution = latestIds.length
    ? evolutionState?.key === evolutionKey ? evolutionState.result : { status: 'loading' }
    : null

  useEffect(() => {
    if (!hasComparisonPair) return
    let active = true
    service.compare(workspaceId, earlierId, laterId, signal).then(
      result => { if (active) setComparisonState({ key: comparisonKey, result }) },
      () => { if (active && !signal?.aborted) setComparisonState({ key: comparisonKey, result: { status: 'failed' } }) }
    )
    return () => { active = false }
  }, [comparisonAttempt, comparisonKey, earlierId, hasComparisonPair, laterId, service, signal, workspaceId])

  useEffect(() => {
    if (!latestIds.length) return
    let active = true
    service.evolution(workspaceId, latestIds, signal).then(
      result => { if (active) setEvolutionState({ key: evolutionKey, result }) },
      () => { if (active && !signal?.aborted) setEvolutionState({ key: evolutionKey, result: { status: 'failed' } }) }
    )
    return () => { active = false }
  }, [evolutionAttempt, evolutionKey, latestIds, service, signal, workspaceId])

  if (!response) return <p role="status">Loading assessment history…</p>
  if (!entries.length) {
    return (
      <div className="career-profile-history-empty">
        <p>{response.status === 'failed'
          ? response.reason === 'workspace-unavailable'
            ? 'Assessment history is unavailable in the active workspace.'
            : 'Assessment history could not be loaded.'
          : listing?.status === 'incompatible'
          ? 'No assessments can be displayed because the saved assessments are incompatible with this version.'
            : 'No completed assessments yet.'}</p>
        {response.status !== 'failed' && (
          <Link className="career-test-completion-button" to="/career-test/assessment">Start Assessment</Link>
        )}
      </div>
    )
  }

  const earlierEntry = entries.find(({ sessionId }) => sessionId === earlierId)
  const laterEntry = entries.find(({ sessionId }) => sessionId === laterId)

  return (
    <div className="career-profile-history-content">
      <section aria-labelledby="career-profile-assessment-history-title">
        <h3 id="career-profile-assessment-history-title">Assessment History</h3>
        <p className="career-profile-history-note">Completed assessments in this workspace, newest first.</p>
        <div className="career-profile-table-scroll" role="region" aria-label="Assessment history" tabIndex={0}>
          <table className="career-profile-history-table">
            <thead>
              <tr><th scope="col">Completed (UTC)</th><th scope="col">Assessment</th><th scope="col">Open</th></tr>
            </thead>
            <tbody>
              {entries.map(entry => (
                <tr key={entry.sessionId}>
                  <th scope="row">{completedAtLabel(entry.completedAt)}</th>
                  <td>Completed</td>
                  <td className="career-profile-history-actions">
                    <Link to={profilePath(entry.sessionId)}>Open profile</Link>
                    <Link to={assessmentResultsPath(entry.sessionId)}>View results</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="career-profile-compare-title">
        <h3 id="career-profile-compare-title">Compare Results</h3>
        <div className="career-profile-compare-selects">
          <label>
            Earlier assessment
            <select value={earlierId} disabled={entries.length < 2}
              onChange={event => setSelection(current => ({ ...current, earlierId: event.target.value }))}>
              {entries.length < 2 && <option value="">Complete a second assessment</option>}
              {entries.map((entry, index) => (
                <option key={entry.sessionId} value={entry.sessionId}
                  disabled={index <= entries.findIndex(item => item.sessionId === laterId)}>
                  {completedAtLabel(entry.completedAt)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Later assessment
            <select value={laterId} disabled={entries.length < 2}
              onChange={event => setSelection(current => ({ ...current, laterId: event.target.value }))}>
              {entries.length < 2 && <option value="">Complete a second assessment</option>}
              {entries.map((entry, index) => (
                <option key={entry.sessionId} value={entry.sessionId}
                  disabled={index >= entries.findIndex(item => item.sessionId === earlierId)}>
                  {completedAtLabel(entry.completedAt)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {entries.length < 2
          ? <p>Complete a second assessment to compare results.</p>
          : <ComparisonMessage comparison={comparison} />}
        {comparison?.status === 'failed' && comparison.reason !== 'workspace-unavailable' && (
          <button type="button" className="career-profile-history-retry" onClick={() => setComparisonAttempt(value => value + 1)}>
            Try comparison again
          </button>
        )}
        {comparison?.status === 'comparable' && earlierEntry && laterEntry && (
          <p className="career-profile-history-note">
            {completedAtLabel(earlierEntry.completedAt)} compared with {completedAtLabel(laterEntry.completedAt)}.
          </p>
        )}
        <ComparisonTable comparison={comparison} />
      </section>

      <section aria-labelledby="career-profile-evolution-title">
        <h3 id="career-profile-evolution-title">Profile Evolution</h3>
        <EvolutionTable evolution={evolution} />
        {evolution?.status === 'failed' && evolution.reason !== 'workspace-unavailable' && (
          <button type="button" className="career-profile-history-retry" onClick={() => setEvolutionAttempt(value => value + 1)}>
            Try evolution again
          </button>
        )}
      </section>
    </div>
  )
}
