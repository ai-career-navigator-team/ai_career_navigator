import SkillActionMenu from './SkillActionMenu'
import SkillProficiencyMeter from './SkillProficiencyMeter'
import { getSkillCategory } from './skillDefinitions.js'
import { getSkillProficiency } from './skillModel.js'

const assessmentLabels = {
  'in-progress': 'Assessment in progress',
  completed: 'Assessment completed',
}

export default function SkillCard({ skill, onEdit, onRemove }) {
  const { level, source } = getSkillProficiency(skill)
  const category = getSkillCategory(skill.category)
  const CategoryIcon = category?.icon
  const assessmentStatus = assessmentLabels[skill.assessment?.status] ?? 'Not assessed'

  return (
    <li className="skill-profile__skill-card">
      <div>
        <h3>{skill.name}</h3>
        <p className="skill-profile__skill-detail skill-profile__category">
          {CategoryIcon && <CategoryIcon size={15} aria-hidden="true" />}
          {category?.label ?? 'Uncategorized'}
        </p>
        {skill.description && <p className="skill-profile__skill-detail">{skill.description}</p>}
      </div>

      <div className="skill-profile__proficiency">
        <p>
          <strong>{level ?? 'Proficiency not set'}</strong>
          {source && <span className="skill-profile__skill-detail">{source}</span>}
        </p>
        {level && <SkillProficiencyMeter level={level} />}
      </div>

      <p className="skill-profile__assessment-status">{assessmentStatus}</p>

      <SkillActionMenu skill={skill} onEdit={onEdit} onRemove={onRemove} />
    </li>
  )
}
