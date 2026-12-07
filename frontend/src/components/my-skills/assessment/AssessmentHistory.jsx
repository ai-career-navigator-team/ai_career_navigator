import { useId, useState } from 'react'
import { useLocale, apiErrorText } from '../../../lib/locale'
import { Link } from 'react-router-dom'
import { History } from 'lucide-react'
import { pathId } from '../../connected/requests'
import { skillLabel } from '../skillLabels.js'
import { skillAssessmentPath } from '../mySkillsSections'

const defaults = { search: '', status: '', sort: 'latest' }

export default function AssessmentHistory({ history, view, children }) {
  const { t, locale } = useLocale()
  const titleId = useId()
  const [filters, setFilters] = useState(defaults)
  const update = (name, value) => setFilters(previous => ({ ...previous, [name]: value }))
  const results = view === 'results'
  const retake = view === 'retake'
  const attempts = history.data?.attempts.filter(attempt => (!results && !retake) || attempt.completed_at) ?? []
  const visible = attempts.filter(attempt =>
    attempt.skill_name.toLocaleLowerCase(locale).includes(filters.search.trim().toLocaleLowerCase(locale)) &&
    (!filters.status || Boolean(attempt.completed_at) === (filters.status === 'completed')))
  if (filters.sort === 'oldest') visible.reverse()
  if (filters.sort === 'highest') visible.sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1))
  return (
    <section className="skill-profile__panel skill-workspace" aria-labelledby={titleId}>
      <h2 id={titleId}>{results || retake ? t('Choose a completed assessment', '选择已完成的评估')
        : t('Assessment History', '评估历史')}</h2>
      {history.loading && <p role="status">{t('Loading history…', '正在加载评估历史…')}</p>}
      {history.error && <p role="alert">{apiErrorText(history.error, t)}{' '}
        <button type="button" onClick={history.reload}>{t('Retry', '重试')}</button></p>}
      {view && attempts.length > 0 && <div className="connected-tools">
        <label>{t('Search by skill', '按技能搜索')}
          <input type="search" value={filters.search} onChange={event => update('search', event.target.value)} />
        </label>
        {!results && !retake && <label>{t('Status', '状态')}
          <select value={filters.status} onChange={event => update('status', event.target.value)}>
            <option value="">{t('All attempts', '所有评估')}</option>
            <option value="completed">{t('Completed', '已完成')}</option>
            <option value="draft">{t('In progress', '进行中')}</option>
          </select>
        </label>}
        <label>{t('Sort by', '排序')}
          <select value={filters.sort} onChange={event => update('sort', event.target.value)}>
            <option value="latest">{t('Newest first', '最新优先')}</option>
            <option value="oldest">{t('Oldest first', '最早优先')}</option>
            <option value="highest">{t('Highest score', '最高分优先')}</option>
          </select>
        </label>
      </div>}
      {visible.length > 0 && <ul className="career-demo-results">{visible.map(attempt => {
        const query = '?session=' + pathId(attempt.id)
        return <li key={attempt.id}>
          <h3>{attempt.skill_name}</h3>
          <p><time dateTime={attempt.created_at}>{new Date(attempt.created_at).toLocaleDateString(locale)}</time>
            {' · '}{skillLabel(t, attempt.difficulty)}{' · '}
            {attempt.completed_at ? (attempt.percent != null ? attempt.percent + '%' : t('Completed', '已完成')) : t('In progress', '进行中')}</p>
          <div className="connected-tools">
            {!retake && (attempt.completed_at
              ? <Link to={skillAssessmentPath + '/results' + query}>{t('View results', '查看结果')}</Link>
              : <Link to={skillAssessmentPath + '/' + pathId(attempt.id)}>{t('Continue', '继续')}</Link>)}
            {attempt.completed_at && !results && <Link to={skillAssessmentPath + '/retake' + query}>{t('Retake assessment', '重新评估')}</Link>}
          </div>
        </li>
      })}</ul>}
      {attempts.length > 0 && !visible.length && <p role="status">{t('No attempts match these filters.', '没有符合筛选条件的评估。')}</p>}
      {history.data && attempts.length === 0 && <div className="skill-profile__empty">
        <span className="skill-profile__icon"><History size={22} aria-hidden="true" /></span>
        <h3>{results || retake ? t('No completed assessments yet.', '暂无已完成的评估。') : t('No assessments yet.', '暂无评估。')}</h3>
      </div>}
      {children}
    </section>
  )
}
