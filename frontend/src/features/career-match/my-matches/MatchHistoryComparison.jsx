import { useState } from 'react'
import {
  toggleHistorySelection,
  resolveHistoryComparison
} from './careerMatchHistoryComparison'

const DIMENSION_LABELS = {
  skills: 'Skills',
  personality: 'Personality',
  interests: 'Interests',
  careerGoals: 'Career Goals'
}

function formatScore(score) {
  return Number.isFinite(score) ? `${score}%` : 'Unavailable'
}

function formatDifference(value, unit = ' pp') {
  if (!Number.isFinite(value)) return 'Unavailable'
  return `${value > 0 ? '+' : ''}${value}${unit}`
}

function Difference({ value, unit }) {
  const direction = value > 0
    ? 'positive'
    : value < 0
      ? 'negative'
      : 'neutral'

  return (
    <strong className={`history-comparison__difference--${direction}`}>
      {formatDifference(value, unit)}
    </strong>
  )
}

function ScoreComparison({ label, previous, current, difference }) {
  return (
    <div className="history-comparison__score">
      <strong>{label}</strong>
      <div className="history-comparison__score-values">
        <span>Previous: {formatScore(previous)}</span>
        <span>Latest: {formatScore(current)}</span>
        <Difference value={difference} />
      </div>
      {[previous, current].map((score, index) => (
        <div
          key={index}
          className="history-comparison__track"
          aria-hidden="true"
        >
          {Number.isFinite(score) && (
            <span
              className={index === 0 ? 'previous' : 'latest'}
              style={{ width: `${score}%` }}
            />
          )}
        </div>
      ))}
    </div>
  )
}

function MatchHistoryComparison({ records }) {
  const [selectedIds, setSelectedIds] = useState([])
  const [showResults, setShowResults] = useState(false)

  const validIds = selectedIds.filter(
    id => records.some(record => record.id === id)
  )

  let comparison = null
  let error = ''

  if (validIds.length === 2) {
    try {
      comparison = resolveHistoryComparison(validIds, records)
    } catch (cause) {
      error = cause.message
    }
  }

  function toggle(id) {
    const result = toggleHistorySelection(validIds, id, records)
    setSelectedIds(result.ids)
    setShowResults(false)
  }

  function clear() {
    setSelectedIds([])
    setShowResults(false)
  }

  return (
    <section
      className="history-comparison"
      aria-labelledby="history-comparison-title"
    >
      <h3 id="history-comparison-title">Compare Previous Matches</h3>
      <p>Select two generations to review changes over time.</p>

      {records.length < 2 ? (
        <p>At least two historical results are required.</p>
      ) : (
        <>
          <div className="history-comparison__selection">
            {records.map(record => (
              <label key={record.id}>
                <input
                  type="checkbox"
                  checked={validIds.includes(record.id)}
                  disabled={
                    validIds.length === 2 &&
                    !validIds.includes(record.id)
                  }
                  onChange={() => toggle(record.id)}
                />
                <span>
                  {new Date(record.generatedAt).toLocaleString()}
                  {' · '}
                  {record.totalMatches} matches
                </span>
              </label>
            ))}
          </div>

          <p role="status">{validIds.length} of 2 results selected</p>

          {error && <p role="alert">{error}</p>}

          <div className="history-comparison__actions">
            <button
              type="button"
              className="match-history-card__button"
              disabled={!comparison}
              aria-expanded={showResults && Boolean(comparison)}
              onClick={() => setShowResults(value => !value)}
            >
              {showResults ? 'Hide Comparison' : 'Compare Results'}
            </button>

            <button
              type="button"
              className="history-comparison__clear"
              disabled={validIds.length === 0}
              onClick={clear}
            >
              Clear Selection
            </button>
          </div>
        </>
      )}

      {showResults && comparison && (
        <div className="history-comparison__results">
          <div className="history-comparison__dates">
            <div>
              <h4>Previous Results</h4>
              <time dateTime={comparison.previous.generatedAt}>
                {new Date(comparison.previous.generatedAt).toLocaleString()}
              </time>
              <p>
                Best match: {comparison.previous.bestMatch?.name ?? 'Unavailable'}
              </p>
              <p>
                {formatScore(comparison.previous.bestMatch?.compatibilityPercent)}
              </p>
            </div>
            <div>
              <h4>Latest Results</h4>
              <time dateTime={comparison.current.generatedAt}>
                {new Date(comparison.current.generatedAt).toLocaleString()}
              </time>
              <p>
                Best match: {comparison.current.bestMatch?.name ?? 'Unavailable'}
              </p>
              <p>
                {formatScore(comparison.current.bestMatch?.compatibilityPercent)}
              </p>
            </div>
          </div>

          <ScoreComparison
            label="Average Compatibility"
            previous={comparison.previous.averageCompatibility}
            current={comparison.current.averageCompatibility}
            difference={comparison.averageDifference}
          />

          <div className="history-comparison__metrics">
            <div>
              <span>Total Matches</span>
              <Difference value={comparison.totalDifference} unit="" />
            </div>
            <div>
              <span>Strong Matches</span>
              <Difference value={comparison.strongDifference} unit="" />
            </div>
            <div>
              <span>Higher Scores</span>
              <strong>{comparison.improvedCount}</strong>
            </div>
            <div>
              <span>Lower Scores</span>
              <strong>{comparison.declinedCount}</strong>
            </div>
            <div>
              <span>Unchanged Scores</span>
              <strong>{comparison.unchangedCount}</strong>
            </div>
            <div>
              <span>Unavailable Differences</span>
              <strong>{comparison.unavailableCount}</strong>
            </div>
          </div>

          <h4>Career Compatibility Changes</h4>

          {comparison.sharedCareers.length === 0 && (
            <p>No careers appear in both generations.</p>
          )}

          {comparison.sharedCareers.map(career => (
            <article
              className="history-comparison__career"
              key={career.id}
            >
              <ScoreComparison
                label={career.name}
                previous={career.previousScore}
                current={career.currentScore}
                difference={career.difference}
              />

              <details>
                <summary>Dimension Changes</summary>
                {career.dimensions.map(dimension => (
                  <ScoreComparison
                    key={dimension.key}
                    label={DIMENSION_LABELS[dimension.key]}
                    previous={dimension.previousScore}
                    current={dimension.currentScore}
                    difference={dimension.difference}
                  />
                ))}
              </details>
            </article>
          ))}

          {[
            ['New Careers', comparison.newCareers],
            ['Careers No Longer Listed', comparison.removedCareers]
          ].map(([label, careers]) => (
            <section key={label} className="history-comparison__career">
              <h4>{label} ({careers.length})</h4>
              {careers.length === 0 ? (
                <p>None</p>
              ) : (
                <ul>
                  {careers.map(career => (
                    <li key={career.id}>
                      {career.name} — {formatScore(career.demoCompatibilityPercent)}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <p>
            Differences are calculated as latest minus previous.
            Score changes do not necessarily indicate skill improvements.
          </p>
        </div>
      )}
    </section>
  )
}

export default MatchHistoryComparison
