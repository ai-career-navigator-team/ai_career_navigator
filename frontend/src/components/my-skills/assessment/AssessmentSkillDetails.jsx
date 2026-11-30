import { useLocale } from '../../../lib/locale'
import { skillLabel } from '../skillLabels'
import { getSkillCategory } from '../profile/skillDefinitions.js'
import { getSkillAssessmentStatus, getSkillProficiency } from '../profile/skillModel.js'

export default function AssessmentSkillDetails({ skill, id }) {
  const { t } = useLocale()
  const category = getSkillCategory(skill.category)
  const CategoryIcon = category?.icon
  const { level, source } = getSkillProficiency(skill)

  return (
    <span id={id} className="skill-assessment__details">
      <span>
        {CategoryIcon && <CategoryIcon size={16} aria-hidden="true" />}
        {skillLabel(t, category?.label ?? 'Uncategorized')}
      </span>
      <span>{skillLabel(t, level ?? 'Proficiency not set')}{source && ` · ${skillLabel(t, source)}`}</span>
      <span>{skillLabel(t, getSkillAssessmentStatus(skill))}</span>
    </span>
  )
}
