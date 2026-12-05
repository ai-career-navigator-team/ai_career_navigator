import { getMatchScoreBreakdown } from './careerMatchUtils'

export default function MatchScoreBreakdown({ career, source }) {
  const dimensions = getMatchScoreBreakdown(career, source)
  const hasScores = dimensions.some(item => item.score !== null)

  return (
    <details className="match-breakdown">
      <summary>Match Score Breakdown</summary>

      <div className="match-breakdown__content">
        {dimensions.map(item => (
          <div className="match-breakdown__item" key={item.key}>
            <div className="match-breakdown__label">
              <span>{item.label}</span>
              <strong>
                {item.score === null ? 'N/A' : `${item.score}%`}
              </strong>
            </div>

            {item.score !== null ? (
              <progress
                className="match-breakdown__progress"
                value={item.score}
                max={100}
                aria-label={item.label}
              />
            ) : (
              <div
                className="match-breakdown__unavailable"
                aria-hidden="true"
              />
            )}
          </div>
        ))}

        <p className="match-breakdown__note">
          {source === 'demonstration'
            ? 'The overall score is demonstration data. Individual scores require connected profile data and a matching engine.'
            : hasScores
              ? 'Individual scores are provided by the matching service. N/A means unavailable.'
              : 'Individual compatibility scores are currently unavailable.'}
        </p>
      </div>
    </details>
  )
}
