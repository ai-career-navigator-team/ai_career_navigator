import { riasecDimensions } from '../../../services/careerProfile/riasecPresentation'

function point(index, position, radius = 88) {
  const angle = index * Math.PI / 3 - Math.PI / 2
  return [150 + Math.cos(angle) * radius * position, 110 + Math.sin(angle) * radius * position]
}

function polygon(dimensions, positionFor) {
  return dimensions.map((dimension, index) => point(index, positionFor(dimension)).join(',')).join(' ')
}

function Radar({ dimensions, scale }) {
  return (
    <section className="career-profile-riasec-radar">
      <h3>RIASEC Radar Chart</h3>
      <svg viewBox="0 0 300 220" aria-hidden="true">
        {[0.25, 0.5, 0.75, 1].map(level => (
          <polygon key={level} points={polygon(dimensions, () => level)} className="career-profile-riasec-grid" />
        ))}
        {dimensions.map(({ id, label }, index) => {
          const [x, y] = point(index, 1)
          const [labelX, labelY] = point(index, 1, 102)
          return (
            <g key={id}>
              <line x1="150" y1="110" x2={x} y2={y} className="career-profile-riasec-grid" />
              <text x={labelX} y={labelY} textAnchor="middle" dominantBaseline="middle">{label[0]}</text>
            </g>
          )
        })}
        <polygon points={polygon(dimensions, dimension => dimension.position)} className="career-profile-riasec-shape" />
      </svg>
      <p>Each axis runs from {scale.min} to {scale.max} {scale.unit}. See the individual scores below.</p>
    </section>
  )
}

export default function CareerProfileRiasec({ profile }) {
  const { dimensions = riasecDimensions, chart, dominant = [], scale, interpretation } = profile ?? {}
  const scoreCount = dimensions.filter(({ score }) => score != null).length

  return (
    <div className="career-profile-riasec">
      {dominant.length > 0 && (
        <section>
          <h3>Dominant Interests</h3>
          <p>{dominant.map(({ label }) => label).join(', ')}</p>
        </section>
      )}
      {chart && <Radar dimensions={dimensions} scale={scale} />}
      <section>
        <h3>Dimension Details</h3>
        {scoreCount < dimensions.length && <p>{scoreCount
          ? 'Some dimension scores are not available yet.'
          : 'RIASEC scores are not available yet.'}</p>}
        <div className="career-profile-riasec-dimensions">
          {dimensions.map(({ id, label, description, score, position }) => (
            <div key={id} className="career-profile-riasec-dimension">
              <details>
                <summary>
                  <span>{label}</span>
                  <span>{score == null ? 'Unavailable' : <bdi>{score}{scale && ` ${scale.unit}`}</bdi>}</span>
                </summary>
                <p>{description}</p>
              </details>
              {position != null && (
                <div className="career-profile-riasec-bar" aria-hidden="true">
                  <span style={{ inlineSize: `${position * 100}%` }} />
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
      <section>
        <h3>RIASEC Interpretation</h3>
        <p dir="auto">{interpretation ?? 'A RIASEC interpretation is not available yet.'}</p>
      </section>
    </div>
  )
}
