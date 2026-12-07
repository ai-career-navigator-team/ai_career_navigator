import { useState } from 'react'
import InterviewComparison from './progress/InterviewComparison'
import { PerformanceEvolution } from './progress/PerformanceCharts'
import { Link } from 'react-router-dom'
import { RequestState } from '../career-demo/DemoPanel'
import useDemoResource from '../career-demo/useDemoResource'
import { useLocale } from '../../lib/locale'
import { interviewEndpoint, interviewHome, interviewModes, resultsUrl } from '../../services/interviewRoutes'
import '../../styles/interview-progress.css'

const metrics = [
  ['sessions', 'Sessions', '面试次数'],
  ['in_progress', 'In progress', '进行中'],
  ['paused', 'Paused', '已暂停'],
  ['completed', 'Completed', '已完成'],
  ['ended_early', 'Ended early', '提前结束'],
  ['answered', 'Answers', '已回答'],
  ['skipped', 'Skipped', '已跳过'],
  ['scored', 'Scored sessions', '已评分面试'],
  ['average_percent', 'Average score', '平均评分']
]

function Metrics({ values }) {
  const { t, locale } = useLocale()
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 })
  return <dl className="progress-facts">
    {metrics.map(([key, en, zh]) => <div key={key}>
      <dt>{t(en, zh)}</dt>
      <dd>{key !== 'average_percent' ? values[key]
        : values[key] === null ? t('No scores yet', '暂无评分') : percent.format(values[key] / 100)}</dd>
    </div>)}
  </dl>
}

const initialScoreFilters = { mode: '', from: '', to: '' }

function RecentPerformance({ records }) {
  const { t, locale } = useLocale()
  const [filters, setFilters] = useState(initialScoreFilters)
  const invalid = Boolean(filters.from && filters.to && filters.from > filters.to)
  const from = filters.from ? new Date(filters.from + 'T00:00:00') : null
  const until = filters.to ? new Date(filters.to + 'T00:00:00') : null
  if (until) until.setDate(until.getDate() + 1)
  const scores = invalid ? [] : records.filter(score => {
    const date = new Date(score.updated_at)
    return (!filters.mode || score.mode === filters.mode) && (!from || date >= from) && (!until || date < until)
  })
  const update = (field, value) => setFilters(previous => ({ ...previous, [field]: value }))
  return <>
    {records.length > 0 && <section className="progress-panel" aria-labelledby="recent-score-filters">
      <h3 id="recent-score-filters">{t('Filter recent scores', '筛选最近评分')}</h3>
      <div className="progress-filter-grid">
        <label><span id="recent-score-mode-label">{t('Interview type', '面试类型')}</span>
          <select aria-labelledby="recent-score-mode-label" value={filters.mode} onChange={event => update('mode', event.target.value)}>
            <option value="">{t('All types', '全部类型')}</option>
            {Object.entries(interviewModes).map(([mode, labels]) => <option key={mode} value={mode}>{t(...labels)}</option>)}
          </select>
        </label>
        {[['from', t('From date', '开始日期')], ['to', t('To date', '结束日期')]].map(([field, label]) => <label key={field}>{label}
          <input type="date" value={filters[field]} aria-invalid={invalid || undefined}
            aria-describedby={invalid ? 'recent-score-date-error' : undefined} onChange={event => update(field, event.target.value)} />
        </label>)}
      </div>
      {invalid && <p id="recent-score-date-error" role="alert">{t('The end date must be on or after the start date.', '结束日期不得早于开始日期。')}</p>}
      <div className="progress-toolbar">
        <p role="status">{t(`Showing ${scores.length} of ${records.length} recent scores`, `显示 ${records.length} 条最近评分中的 ${scores.length} 条`)}</p>
        <button type="button" className="interview-secondary" onClick={() => setFilters(initialScoreFilters)}>{t('Clear filters', '清除筛选')}</button>
      </div>
    </section>}
    {scores.length > 0 && <PerformanceEvolution points={[...scores].reverse().map(score => ({
      runningAverage: null,
      record: { score: score.max_points > 0 ? Math.round(score.points / score.max_points * 100) : null, date: new Date(score.updated_at),
        session: { id: score.id, interviewType: score.mode, configuration: { role: score.profession?.title ?? t('Practice interview', '练习面试') } } },
    }))} />}
    <InterviewComparison records={scores} />
    <section className="progress-panel">
      <h3>{t('Recent scores', '最近评分')}</h3>
      <p>{t('Scores reflect the rubric for the main questions you answered. Answer coverage helps compare sessions.',
        '评分基于已回答主问题的评分标准。回答覆盖率有助于比较不同面试。')}</p>
      {scores.length === 0 ? <p>{records.length ? t('No scores match these filters.', '没有符合筛选条件的评分。')
        : t('No scores yet', '暂无评分')}</p> : <ul className="interview-history-list">
        {scores.map(score => <li className="interview-history-record" key={score.id}>
          <div>
            <h4>{interviewModes[score.mode] ? t(...interviewModes[score.mode]) : score.mode}</h4>
            <p>{new Date(score.updated_at).toLocaleString(locale)} · {score.points}/{score.max_points} · {t('Answered', '已回答')} {score.answered}/{score.planned}</p>
            {score.ended_early && <p>{t('Ended early', '提前结束')}</p>}
          </div>
          <Link className="interview-secondary" to={resultsUrl(score.id)}>{t('View Results', '查看结果')}</Link>
        </li>)}
      </ul>}
    </section>
  </>
}

export default function InterviewAnalytics() {
  const { t } = useLocale()
  const resource = useDemoResource(interviewEndpoint + '/analytics')
  const data = resource.data
  return <main className="interview-main interview-progress-page">
    <nav className="progress-breadcrumb">
      <Link to={interviewHome}>{t('Back to Interview Simulator', '返回模拟面试')}</Link>
    </nav>
    <div className="progress-toolbar">
      <h2>{t('Progress & Performance', '进度与表现')}</h2>
      <Link className="interview-secondary" to={interviewHome + '/history'}>{t('Interview History', '面试历史')}</Link>
    </div>
    <RequestState {...resource} retry={resource.reload} />
    {data && <>
      <section className="progress-panel">
        <h3>{t('Practice activity', '练习活动')}</h3>
        <Metrics values={data.totals} />
      </section>
      {Object.keys(data.by_mode).length > 0 && <section className="progress-panel">
        <h3>{t('Performance by interview type', '各面试类型的表现')}</h3>
        <div className="progress-type-grid">{Object.entries(data.by_mode).map(([mode, values]) =>
          <article key={mode}>
            <h4>{interviewModes[mode] ? t(...interviewModes[mode]) : mode}</h4>
            <Metrics values={values} />
          </article>)}</div>
      </section>}
      <RecentPerformance records={data.recent_scores} />
    </>}
  </main>
}
