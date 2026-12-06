import { ArrowDown, ArrowRight, ArrowUp } from 'lucide-react'
import { compareAssessmentScores, selectAssessmentTrend, selectComparableAssessment } from './assessmentComparison.js'
import useAssessmentSessionRecords from './useAssessmentSessionRecords'

const directions = {
  higher: { Icon: ArrowUp, text: 'Higher score' },
  lower: { Icon: ArrowDown, text: 'Lower score' },
  unchanged: { Icon: ArrowRight, text: 'Unchanged score' },
}

export default function AssessmentComparisonPanels({ record, repository }) {
  const { records, loading, error, reload } = useAssessmentSessionRecords(repository, record.scope)
  const current = selectComparableAssessment(record)
  const previous = selectComparableAssessment(records.find(attempt =>
    attempt.id === record.session.retakeOf && attempt.skillId === record.skillId))
  const comparison = compareAssessmentScores(previous, current)
  const trend = selectAssessmentTrend(records, current)

  return (
    <>
      {record.session.retakeOf && (
        <section className="skill-profile__panel skill-assessment__setup">
          <h2>Retake Comparison</h2>
          {loading ? <p role="status">Loading previous assessment…</p> : (
            <>
              <div className="skill-assessment__result-grid">
                <ComparisonAttempt title="Previous assessment" attempt={previous} />
                <ComparisonAttempt title="New assessment" attempt={current} />
              </div>
              {comparison.difference !== null ? <ScoreChange comparison={comparison} /> : (
                <p>{comparison.status === 'incompatible'
                  ? 'Direct comparison is unavailable because the settings, source, or evaluation method differ.'
                  : 'Direct comparison requires a validated score for both attempts.'}</p>
              )}
            </>
          )}
        </section>
      )}
      <section className="skill-profile__panel skill-assessment__setup">
        <h2>Assessment Progress</h2>
        {error ? (
          <div role="alert">
            <p>Assessment progress could not be loaded.</p>
            <button className="skill-profile__back" type="button" onClick={reload}>Retry</button>
          </div>
        ) : loading ? <p role="status">Loading assessment progress…</p> : trend.length < 2 ? (
          <p>At least two comparable completed scores are needed to show a trend.</p>
        ) : (
          <>
            <ScoreChange comparison={compareAssessmentScores(trend.at(-2), trend.at(-1))} />
            <ol className="skill-assessment__dimensions">
              {trend.map((attempt, index) => (
                <li key={attempt.id}>
                  <div>
                    <strong><time dateTime={attempt.date}>{new Date(attempt.date).toLocaleString()}</time>{attempt.id === current.id ? ' · This attempt' : ''}</strong>
                    <span>{attempt.result.overallScore} / 100</span>
                  </div>
                  <meter min={0} max={100} value={attempt.result.overallScore} aria-label={`Comparable assessment ${index + 1}`}
                    aria-valuetext={`${attempt.result.overallScore} out of 100`} />
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
    </>
  )
}

function ComparisonAttempt({ title, attempt }) {
  return (
    <div className="skill-assessment__question-context">
      <h3>{title}</h3>
      {attempt ? (
        <>
          <p><time dateTime={attempt.date}>{new Date(attempt.date).toLocaleDateString()}</time></p>
          <p>Score {attempt.result.overallScore === null ? 'unavailable' : `${attempt.result.overallScore} / 100`}</p>
          <p>Assessed proficiency {attempt.result.assessedProficiency ?? 'unavailable'}</p>
        </>
      ) : <p>Evaluation unavailable.</p>}
    </div>
  )
}

function ScoreChange({ comparison }) {
  const { Icon, text } = directions[comparison.status]
  const value = comparison.difference
  return (
    <p className="skill-assessment__session-meta">
      <span><Icon size={17} aria-hidden="true" /> {text} · {value > 0 ? '+' : ''}{value} percentage points</span>
    </p>
  )
}
