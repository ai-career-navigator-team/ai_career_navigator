import { useState } from 'react'
import { History, CalendarDays, Trophy, Briefcase } from 'lucide-react'
import { careerMatchHistoryRepository } from './careerMatchHistoryRepository'
import { getCareerComparisonProfileKey } from './careerComparisonUtils'
import MatchScoreBreakdown from './MatchScoreBreakdown'
import MatchHistoryComparison from './MatchHistoryComparison'

function formatScore(score) {
  return Number.isFinite(score) ? `${score}%` : 'Unavailable'
}

function MatchHistoryPanel({ profile }) {
  const [expandedId, setExpandedId] = useState(null)

  const isGuest = getCareerComparisonProfileKey(profile) === 'guest'

  let records = []
  let error = ''

  if (!isGuest) {
    try {
      records = careerMatchHistoryRepository.list(profile)
    } catch {
      error = 'Match History could not be loaded.'
    }
  }

  return (
    <section className="my-matches-history" aria-labelledby="match-history-title">
      <header className="my-matches-history__intro">
        <h2 id="match-history-title">Match History</h2>
        <p>Review your previous career matches and track your progress.</p>
      </header>

      {error ? (
        <div className="my-matches-history__empty" role="alert">
          <h3>{error}</h3>
          <p>Try refreshing the page.</p>
        </div>
      ) : records.length === 0 ? (
        <div className="my-matches-history__empty" role="status">
          <span className="my-matches-history__icon" aria-hidden="true">
            <History size={27} strokeWidth={1.8} />
          </span>
          <h3>No match history yet.</h3>
          <p>
            {isGuest
              ? 'An identified profile is required to save match history.'
              : 'Your successfully generated career matches will appear here.'}
          </p>
          <p>Demonstration results are not saved as personal history.</p>
        </div>
      ) : (
        <div className="match-history-list">
          <MatchHistoryComparison records={records} />
          {records.map(record => {
            const expanded = expandedId === record.id

            return (
              <article className="match-history-card" key={record.id}>
                <header className="match-history-card__header">
                  <CalendarDays size={20} aria-hidden="true" />
                  <div>
                    <h3>Career Match Results</h3>
                    <time dateTime={record.generatedAt}>
                      {new Date(record.generatedAt).toLocaleString()}
                    </time>
                  </div>
                </header>

                <div className="match-history-card__stats">
                  <div>
                    <Briefcase size={18} aria-hidden="true" />
                    <span>Total Matches</span>
                    <strong>{record.totalMatches}</strong>
                  </div>
                  <div>
                    <Trophy size={18} aria-hidden="true" />
                    <span>Strong Matches</span>
                    <strong>{record.strongMatches}</strong>
                  </div>
                  <div>
                    <span>Average Compatibility</span>
                    <strong>{formatScore(record.averageCompatibility)}</strong>
                  </div>
                  <div>
                    <span>Best Match</span>
                    <strong>{record.bestMatch?.name ?? 'Unavailable'}</strong>
                    <span>
                      {formatScore(record.bestMatch?.compatibilityPercent)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className="match-history-card__button"
                  aria-expanded={expanded}
                  onClick={() => setExpandedId(expanded ? null : record.id)}
                >
                  {expanded ? 'Hide Results' : 'View Results'}
                </button>

                {expanded && (
                  <section
                    className="match-history-card__results"
                    aria-label="Historical career results"
                  >
                    <h4>Original Match Results</h4>
                    <p>These results reflect the original generation.</p>

                    {record.matches.length === 0 && (
                      <p>No careers were returned in this generation.</p>
                    )}

                    {record.matches.map(career => (
                      <article
                        className="match-history-result"
                        key={career.id}
                      >
                        <div className="match-history-result__heading">
                          <h5>{career.name}</h5>
                          <strong>
                            {formatScore(career.demoCompatibilityPercent)}
                          </strong>
                        </div>
                        <span>{career.category}</span>
                        <p>{career.description}</p>

                        {career.keywords.length > 0 && (
                          <p>{career.keywords.join(' · ')}</p>
                        )}

                        <MatchScoreBreakdown
                          career={career}
                          source={record.source}
                        />
                      </article>
                    ))}
                  </section>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default MatchHistoryPanel
