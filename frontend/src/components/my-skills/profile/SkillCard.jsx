import { skillLabel } from '../skillLabels'
import { useLocale } from '../../../lib/locale'
import SkillActionMenu from './SkillActionMenu'
import SkillProficiencyMeter from './SkillProficiencyMeter'
import { getSkillCategory } from './skillDefinitions.js'
import { getSkillAssessmentStatus, getSkillProficiency } from './skillModel.js'

const copy = {
  'Not assessed': '未评估',
  'Assessment completed': '评估已完成',
  'Self-reported': '自评',
  'Assessment in progress': '评估进行中',
  'Assessed': '已评估'
}

export default function SkillCard({ skill, onEdit, onRemove }) {
  const { t } = useLocale()
  const { level, source } = getSkillProficiency(skill)
  const category = getSkillCategory(skill.category)
  const CategoryIcon = category?.icon
  const assessmentStatus = getSkillAssessmentStatus(skill)

  return (
    <li className="skill-profile__skill-card">
      <div>
        <h3>{skill.name}</h3>
        <p className="skill-profile__skill-detail skill-profile__category">
          {CategoryIcon && <CategoryIcon size={15} aria-hidden="true" />}
          {skillLabel(t, category?.label ?? 'Uncategorized')}
        </p>
        {skill.description && <p className="skill-profile__skill-detail">{skill.description}</p>}
      </div>

      <div className="skill-profile__proficiency">
        <p>
          <strong>{level ? t(level, ({Beginner:'入门',Elementary:'初级',Intermediate:'中级',Advanced:'高级',Expert:'专家'})[level]) : t('Proficiency not set','尚未设置熟练程度')}</strong>
          {source && <span className="skill-profile__skill-detail">{t(source, copy[source] ?? source)}</span>}
        </p>
        {level && <SkillProficiencyMeter level={level} />}
        {skill.assessment && skill.proficiency && <p className="skill-profile__skill-detail">
          {t('Self-reported', '自评')} · {skillLabel(t, skill.proficiency)}
        </p>}
      </div>

      <p className="skill-profile__assessment-status">{t(assessmentStatus, copy[assessmentStatus] ?? assessmentStatus)}</p>

      <SkillActionMenu skill={skill} onEdit={onEdit} onRemove={onRemove} />
    </li>
  )
}
