import { getSkillCategory } from '../profile/skillDefinitions.js'
import { getSkillAssessmentStatus, getSkillProficiency } from '../profile/skillModel.js'
import { skillAssessmentLabels } from '../profile/skillAssessmentProfile.js'

export default function AssessmentSkillDetails({ skill, id }) {
  const category = getSkillCategory(skill.category)
  const CategoryIcon = category?.icon
  const { level, source } = getSkillProficiency(skill)

  return (
    <span id={id} className="skill-assessment__details">
      <span>
        {CategoryIcon && <CategoryIcon size={16} aria-hidden="true" />}
        {category?.label ?? 'Uncategorized'}
      </span>
      <span>{level ?? 'Proficiency not set'}{source && ` · ${source}`}</span>
      <span>{skill.assessmentActivity ? skillAssessmentLabels[skill.assessmentActivity.status] : getSkillAssessmentStatus(skill)}</span>
    </span>
  )
}
