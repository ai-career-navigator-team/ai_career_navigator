import { useState } from 'react'
import { riasecDimensions } from '../../../services/careerProfile/riasecPresentation'
import { assessmentHistoryDate } from './assessmentHistoryDate'

const colors = ['#5840b6', '#045b98', '#9c2864', '#23654c', '#925018', '#536271']
const dashPatterns = ['', '8 4', '2 4', '12 4', '8 4 2 4', '4 4']
const width = 720
const height = 240
const padding = 14

export default function CareerProfileEvolutionChart({ points, scale }) {
  const [hidden, setHidden] = useState([])
  const dimensions = riasecDimensions.map((dimension, index) => ({
    ...dimension, color: colors[index], dash: dashPatterns[index],
    hasValues: points.some(point => Number.isFinite(point.scores[dimension.id]))
  }))
  const visible = dimensions.filter(dimension => dimension.hasValues && !hidden.includes(dimension.id))
  const x = index => points.length === 1 ? width / 2 : padding + index * (width - 2 * padding) / (points.length - 1)
  const y = score => height - padding - ((score - scale.min) / (scale.max - scale.min)) * (height - 2 * padding)

  return (
    <div className="career-profile-evolution-chart">
      <fieldset>
        <legend>Visible RIASEC dimensions</legend>
        <div className="career-profile-evolution-controls">
          {dimensions.map(({ id, label, color, dash, hasValues }) => (
            <label key={id}>
              <input type="checkbox" disabled={!hasValues} checked={hasValues && !hidden.includes(id)}
                onChange={event => {
                  const checked = event.target.checked
                  setHidden(current => checked ? current.filter(item => item !== id) : [...current, id])
                }} />
              <svg width="22" height="12" aria-hidden="true"><line x1="1" y1="6" x2="21" y2="6"
                stroke={color} strokeWidth="3" strokeDasharray={dash} /></svg>
              {label}{!hasValues && ' (unavailable)'}
            </label>
          ))}
        </div>
      </fieldset>
      {!scale ? <p>No compatible RIASEC scores are available for this period.</p> : !visible.length ? (
        <p>Select a dimension to display its scores.</p>
      ) : (
        <>
          <p>Scores in <span dir="auto">{scale.unit}</span>. Assessments are spaced evenly in completion order.</p>
          <div className="career-profile-evolution-plot">
            <div className="career-profile-evolution-axis" aria-hidden="true"><span>{scale.max}</span><span>{scale.min}</span></div>
            <svg viewBox={`0 0 ${width} ${height}`} role="img"
              aria-label="RIASEC scores by assessment in completion order. Missing or incompatible scores interrupt the lines. Exact scores are in the table.">
              {[padding, height / 2, height - padding].map(line => (
                <line key={line} x1={padding} x2={width - padding} y1={line} y2={line} stroke="#c6cee5" />
              ))}
              {visible.map(({ id, color, dash }) => (
                <g key={id} stroke={color}>
                  {points.map((point, index) => {
                    const score = point.scores[id]
                    const previous = points[index - 1]?.scores[id]
                    if (!Number.isFinite(score)) return null
                    return <g key={point.sessionId}>
                      {Number.isFinite(previous) && <line x1={x(index - 1)} y1={y(previous)} x2={x(index)} y2={y(score)}
                        strokeWidth="3" strokeDasharray={dash} vectorEffect="non-scaling-stroke" />}
                      <circle cx={x(index)} cy={y(score)} r="5" fill="white" strokeWidth="3" />
                    </g>
                  })}
                </g>
              ))}
            </svg>
          </div>
          <div className="career-profile-evolution-dates">
            <time dateTime={points[0].completedAt}>{assessmentHistoryDate.format(new Date(points[0].completedAt))}</time>
            {points.length > 1 && <time dateTime={points.at(-1).completedAt}>{assessmentHistoryDate.format(new Date(points.at(-1).completedAt))}</time>}
          </div>
          <details className="career-profile-evolution-score-data">
            <summary>RIASEC score data</summary>
            <div className="career-profile-evolution-table" role="region" aria-label="RIASEC score table" tabIndex={0}>
              <table>
                <thead><tr><th scope="col">Completed (UTC)</th>{visible.map(({ id, label }) => <th key={id} scope="col">{label}</th>)}</tr></thead>
                <tbody>{points.map(point => (
                  <tr key={point.sessionId}>
                    <th scope="row"><time dateTime={point.completedAt}>{assessmentHistoryDate.format(new Date(point.completedAt))}</time></th>
                    {visible.map(({ id }) => <td key={id}>{point.scores[id] ?? 'Unavailable'}</td>)}
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </div>
  )
}
