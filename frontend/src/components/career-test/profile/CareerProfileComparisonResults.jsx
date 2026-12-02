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

function RiasecComparison({ comparison }) {
  const scores = new Map(comparison.scores?.map(score => [score.id, score]))
  return (
    <section className="career-profile-card career-profile-comparison-card">
      <h3>RIASEC Comparison</h3>
      {comparison.status === 'comparable' ? (
        <table>
          <caption>Scores in <span dir="auto">{comparison.scale.unit}</span></caption>
          <thead><tr><th scope="col">Dimension</th><th scope="col">Assessment A</th><th scope="col">Assessment B</th></tr></thead>
          <tbody>
            {riasecDimensions.map(({ id, label }) => (
              <tr key={id}><th scope="row">{label}</th><td>{scores.get(id)?.before ?? 'Unavailable'}</td>
                <td>{scores.get(id)?.after ?? 'Unavailable'}</td></tr>
            ))}
          </tbody>
        </table>
      ) : <p>{scoreMessages[comparison.status] ?? 'RIASEC scores are unavailable for comparison.'}</p>}
    </section>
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
            {sides[index]?.status !== 'ready' && <p>Analysis is unavailable for this assessment.</p>}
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
        </section>
      ))}
    </section>
  )
}
