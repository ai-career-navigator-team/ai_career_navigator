import { useLocale, apiErrorText } from '../../../lib/locale'
import { Link } from 'react-router-dom'
import { History } from 'lucide-react'
import { useId } from 'react'
import { skillAssessmentPath } from '../mySkillsSections'

export default function AssessmentHistory({ history }) {
  const { t, locale } = useLocale()
  const titleId = useId()
  return (
    <section className="skill-profile__panel" aria-labelledby={titleId}>
      <h2 id={titleId}>{t('Assessment History','评估历史')}</h2>
      {history.loading && <p role="status">{t('Loading history…', '正在加载评估历史…')}</p>}
      {history.error && <p role="alert">{apiErrorText(history.error, t)}{' '}
        <button type="button" onClick={history.reload}>{t('Retry', '重试')}</button></p>}
      {history.data?.attempts.length > 0 && <ul>{history.data.attempts.map(attempt => <li key={attempt.id}>
        <Link to={`${skillAssessmentPath}/${attempt.id}`}>{attempt.skill_name} · {new Date(attempt.created_at).toLocaleDateString(locale)} · {
          attempt.completed_at ? `${attempt.percent}%` : t('Continue', '继续')
        }</Link>
      </li>)}</ul>}
      {history.data?.attempts.length === 0 && <div className="skill-profile__empty">
        <span className="skill-profile__icon"><History size={22} aria-hidden="true" /></span>
        <h3>{t('No assessments yet.','暂无评估。')}</h3>
      </div>}
    </section>
  )
}
