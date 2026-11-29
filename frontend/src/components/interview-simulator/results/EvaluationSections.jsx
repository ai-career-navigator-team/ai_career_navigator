import { useLocale } from '../../../lib/locale'
import ResultsFacts from './ResultsFacts'

const statusLabels = {
  unavailable: 'Evaluation unavailable',
  pending: 'Evaluation pending',
  processing: 'Evaluation processing',
  failed: 'Evaluation could not be loaded'
}

export function PerformanceOverview({ overview, evaluation, onRetry }) {
  const { t, locale } = useLocale()
  const completed = evaluation.status === 'completed'
  return (
    <section className="interview-results-panel interview-results-overview" aria-labelledby="result-overview-title">
      <div className="interview-score">
        <h3>{t('Overall score', '总评分')}</h3>
        {completed ? (
          <div className="interview-score-ring" role="img" aria-label={`Overall score ${evaluation.overallScore} out of 100`}
            style={{ '--score': `${evaluation.overallScore}%` }}>
            <span>{evaluation.overallScore}%</span>
          </div>
        ) : <p role="status">{locale === 'zh-CN' ? ({ unavailable: '评估暂不可用', pending: '等待评估', processing: '正在评估', failed: '无法加载评估' }[evaluation.status] ?? '正在加载评估…') : (statusLabels[evaluation.status] ?? 'Loading evaluation…')}</p>}
        {completed && <p>{evaluation.points}/{evaluation.maxPoints}</p>}
        {['failed', 'pending', 'processing'].includes(evaluation.status) &&
          <button type="button" className="interview-secondary" onClick={onRetry}>{t('Check Evaluation', '查看评估')}</button>}
      </div>
      <div>
        <h3 id="result-overview-title">{t('Performance overview', '表现总览')}</h3>
        <ResultsFacts entries={overview} />
      </div>
    </section>
  )
}

export function EvaluationBreakdown({ evaluation }) {
  const { t } = useLocale()
  const categories = evaluation.categories ?? []
  return (
    <section className="interview-results-panel">
      <h3>{t('Performance breakdown', '表现明细')}</h3>
      <ul className="interview-evaluation-categories">
        {categories.map(({ label, score }) => (
          <li key={label}>
            <span>{label}</span>
            <progress max={100} value={score} aria-label={label} />
            <strong>{score}%</strong>
          </li>
        ))}
      </ul>
      {!categories.length && <p>{t('Unavailable', '暂无数据')}</p>}
    </section>
  )
}

export function EvaluationFeedback({ evaluation }) {
  const { t } = useLocale()
  const feedback = evaluation.feedback
  const sections = [
    [t('Strengths', '优势'), feedback?.strengths],
    [t('Areas for improvement', '可改进之处'), feedback?.improvements],
    [t('Recommendations', '建议'), feedback?.recommendations],
    [t('Knowledge gaps', '知识差距'), feedback?.knowledge]
  ]
  return (
    <section className="interview-results-panel">
      <h3>{t('AI feedback', 'AI 反馈')}</h3>
      <div className="interview-feedback-grid">
        {feedback?.overall && <div><h4>{t('Overall feedback', '总体反馈')}</h4><p>{feedback.overall}</p></div>}
        {sections.map(([label, items]) => (
          <div key={label}>
            <h4>{label}</h4>
            {items?.length ? <ul>{items.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p>{t('Unavailable', '暂无数据')}</p>}
          </div>
        ))}
      </div>
    </section>
  )
}
