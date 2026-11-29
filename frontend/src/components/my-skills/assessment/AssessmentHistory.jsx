import { useLocale } from '../../../lib/locale'
import { History } from 'lucide-react'
import { useId } from 'react'

export default function AssessmentHistory({ skills }) {
  const { t } = useLocale()
  const titleId = useId()
  const records = skills?.filter(skill => skill.assessment?.status === 'completed') ?? []

  return (
    <section className="skill-profile__panel" aria-labelledby={titleId}>
      <h2 id={titleId}>{t('Assessment History','评估历史')}</h2>
      {records.length ? <ul>{records.map(skill => <li key={skill.id}>{skill.name} · {skill.assessment.proficiency}</li>)}</ul> : <div className="skill-profile__empty">
        <span className="skill-profile__icon"><History size={22} aria-hidden="true" /></span>
        <h3>{t('No assessments yet.','暂无评估。')}</h3>
        <p>{t('Practical ratings appear here when recorded.','已记录的实操评分将在此显示。')}</p>
      </div>}
    </section>
  )
}
