import { useLocale } from '../../../lib/locale'
import { skillLabel } from '../skillLabels'
import { useId } from 'react'
import { getAssessmentType } from './assessmentConfiguration.js'

export default function AssessmentConfigurationSummary({ skill, configuration }) {
  const { t } = useLocale()
  const id = useId()
  const type = getAssessmentType(configuration.type)
  const summary = [
    [t('Selected skill', '所选技能'), skill.name],
    [t('Assessment type', '评估类型'), skillLabel(t, type.label)],
    [t('Difficulty', '难度'), skillLabel(t, configuration.difficulty)],
    [t('Number of questions', '题目数量'), configuration.questionCount],
    [t('Estimated duration', '预计时长'), t(`About ${configuration.estimatedMinutes} minutes`, `约 ${configuration.estimatedMinutes} 分钟`)],
  ]

  return (
    <section className="skill-profile__panel skill-assessment__setup" aria-labelledby={id}>
      <h2 id={id}>{t('Assessment Summary', '评估摘要')}</h2>
      <dl className="skill-assessment__summary" aria-live="polite">
        {summary.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="skill-assessment__details">
        {t('Every assessment includes at least one practical task.', '每次评估至少包含一道实操任务。')}
      </p>
    </section>
  )
}
