import { useLocale } from '../../../../lib/locale'
import { availabilityLabels, classifications } from '../analysisScoreCatalog'

export function ScoreLabel({ result }) {
  if (result.availability !== 'available') return <span>{availabilityLabels[result.availability]}</span>
  const band = classifications.find(item => item.id === result.classification)
  return <span className="analysis-score-label" data-band={band?.id}>{result.label ?? band?.label}</span>
}

export default function ScoreOverview({ overall }) {
  const { t } = useLocale()
  const available = overall.availability === 'available'
  const score = available ? Math.round(overall.score) : null
  return (
    <section className="analyze-cv-card analysis-score-overview">
      <h2>{t('Overall CV Score','简历总评分')}</h2>
      <div className="analysis-score-overview-body">
        {available && (
          <div className="analysis-score-ring" data-band={overall.classification} role="img" aria-label={score + ' out of 100'}>
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="52" />
              {score > 0 && <circle cx="60" cy="60" r="52" pathLength="100" strokeDasharray={score + ' 100'}
                transform="rotate(-90 60 60)" />}
            </svg>
            <span aria-hidden="true"><strong>{score}</strong> / 100</span>
          </div>
        )}
        <div>
          <p><ScoreLabel result={overall} /></p>
          {!available && <p>{t('Overall score unavailable.','暂无总评分。')}</p>}
          {overall.summary && <p dir="auto">{overall.summary}</p>}
        </div>
      </div>
    </section>
  )
}
