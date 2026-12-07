import { useEffect, useRef } from 'react'
import { riasecDimensions } from '../../../services/careerProfile/riasecPresentation'
import { assessmentHistoryDate } from './assessmentHistoryDate'

import { ProfileAnalysisText } from './ProfileAnalysisText'
import { qualitativeSections } from './profileAnalysisFields'

const scoreMessages = {
  'analysis-unavailable': 'Both assessments need available analysis to compare RIASEC scores.',
  incompatible: 'These assessments do not share a verified RIASEC scoring scale and methodology.',
  'no-shared-scores': 'No RIASEC dimensions have valid scores in both assessments.'
}

const scoreFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 2 })
const differenceFormat = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' })
const formatScore = (format, value) => format.format(value === 0 ? 0 : value).replace(/^-/, '−')
const dimensionLabels = new Map(riasecDimensions.map(({ id, label }) => [id, label]))

function formatDifference(value) {
  const formatted = formatScore(differenceFormat, value)
  if (value !== 0 && formatted === differenceFormat.format(0)) return value > 0 ? '+<0.01' : '−<0.01'
  return formatted
}

function UnavailableScore() {
  return <><span aria-hidden="true">—</span><span className="sr-only">Unavailable</span></>
}

function ScoreValue({ value, scale, side }) {
  if (value === null) return <UnavailableScore />
  const fill = (value - scale.min) / (scale.max - scale.min)
  return (
    <>
      <bdi>{formatScore(scoreFormat, value)}</bdi>
      <div className={`career-profile-riasec-bar career-profile-comparison-bar-${side}`} aria-hidden="true">
        <span style={{ inlineSize: `${fill * 100}%` }} />
      </div>
    </>
  )
}

function RiasecComparison({ comparison }) {
  const { scores, scale, status, chronologyAvailable } = comparison
  return (
    <section className="career-profile-card career-profile-comparison-card">
      <h3>RIASEC Comparison</h3>
      {status !== 'comparable' && <p>{scoreMessages[status] ?? 'RIASEC scores are unavailable for comparison.'}</p>}
      {scores && (
        <table className="career-profile-comparison-scores">
          <caption>Scores in <bdi>{scale.unit}</bdi>. Difference is the newer assessment score minus the older assessment score, regardless of selection order.
            Differences are rounded to two decimal places.
            {!chronologyAvailable && ' Differences are unavailable because the completion timestamps do not establish an order.'}
            {scores.some(score => score.difference === null) && ' A dash means unavailable.'}
          </caption>
          <thead>
            <tr>
              <th scope="col">Dimension</th>
              <th scope="col" aria-label="Assessment A"><span className="career-profile-score-side-label">Assessment </span>A</th>
              <th scope="col" aria-label="Assessment B"><span className="career-profile-score-side-label">Assessment </span>B</th>
              <th scope="col">Difference</th>
            </tr>
          </thead>
          <tbody>
            {scores.map(({ id, before, after, difference }) => (
              <tr key={id}>
                <th scope="row">{dimensionLabels.get(id)}</th>
                <td><ScoreValue value={before} scale={scale} side="a" /></td>
                <td><ScoreValue value={after} scale={scale} side="b" /></td>
                <td>{difference === null ? <UnavailableScore /> : <bdi>{formatDifference(difference)}</bdi>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

function MatchGroup({ tone, title, labels, empty }) {
  return (
    <div className="career-profile-match-group" data-tone={tone}>
      <h4>{title}</h4>
      {labels.length ? (
        <ul className="career-profile-match-chips" role="list">
          {labels.map(label => <li key={label} dir="auto">{label}</li>)}
        </ul>
      ) : <p>{empty}</p>}
    </div>
  )
}

function RecordedMatches({ field, matches }) {
  const interests = field === 'interests'
  const noun = interests ? 'interests' : 'strengths'
  const explanation = interests
    ? 'Matching compares recorded interest lists. Different wording can describe the same interest.'
    : 'These strengths reflect assessment interpretations. Professional competencies require independent verification.'

  if (matches.status === 'unavailable') {
    const { left, right } = matches.available
    const unavailable = left ? 'Assessment B’s list is unavailable.' : right ? 'Assessment A’s list is unavailable.' : 'Both lists are unavailable.'
    return <><p>{explanation}</p><p>Matching needs two available lists. {unavailable}</p></>
  }

  const { shared, onlyA, onlyB } = matches
  return (
    <>
      <p>{explanation}</p>
      {!onlyA.length && !onlyB.length && <p>{shared.length
        ? `Both assessments recorded the same ${noun}.` : 'Both assessments reported empty lists.'}</p>}
      <div className="career-profile-match-groups">
        <MatchGroup tone="shared" title={interests ? 'Shared Interests' : 'Shared Strengths'} labels={shared} empty={`No shared ${noun}.`} />
        <MatchGroup tone="a" title="Only in Assessment A" labels={onlyA} empty="None." />
        <MatchGroup tone="b" title="Only in Assessment B" labels={onlyB} empty="None." />
      </div>
    </>
  )
}

export default function CareerProfileComparisonResults({ comparison, entries }) {
  const sides = [comparison.left, comparison.right]
  const heading = useRef(null)
  useEffect(() => { heading.current?.focus() }, [])
  return (
    <section className="career-profile-comparison-results" aria-labelledby="career-profile-compared">
      <h2 id="career-profile-compared" ref={heading} tabIndex={-1}>Comparison Results</h2>
      <div className="career-profile-comparison-columns">
        {entries.map((entry, index) => (
          <div className="career-profile-card career-profile-comparison-side" key={entry.sessionId}>
            <h3>Assessment {index === 0 ? 'A' : 'B'}</h3>
            <p><time dateTime={entry.completedAt}>{assessmentHistoryDate.format(new Date(entry.completedAt))}</time> (UTC)</p>
            {sides[index]?.status !== 'ready' && <p>{sides[index]?.reason === 'invalid-analysis'
              ? 'Analysis could not be verified for this assessment.' : 'Analysis is unavailable for this assessment.'}</p>}
          </div>
        ))}
      </div>
      <RiasecComparison comparison={comparison} />
      {qualitativeSections.map(({ title, section, fields }) => (
        <section className="career-profile-card career-profile-comparison-card" key={title}>
          <h3>{title} Comparison</h3>
          <div className="career-profile-comparison-columns">
            {entries.map((entry, index) => {
              const data = sides[index]?.profile?.sections?.[section]
              return (
                <div className="career-profile-comparison-side" key={entry.sessionId}>
                  <h4>Assessment {index === 0 ? 'A' : 'B'}</h4>
                  {data && Object.keys(data).length ? fields.map(([field, label]) => (
                    <div className="career-profile-comparison-field" key={field}>
                      {fields.length > 1 && <h5>{label}</h5>}
                      <ProfileAnalysisText value={data[field]} />
                    </div>
                  )) : <p>Unavailable.</p>}
                </div>
              )
            })}
          </div>
          {section === 'interestsAndStrengths' && (
            <RecordedMatches field={fields[0][0]} matches={comparison.matches[fields[0][0]]} />
          )}
        </section>
      ))}
    </section>
  )
}
