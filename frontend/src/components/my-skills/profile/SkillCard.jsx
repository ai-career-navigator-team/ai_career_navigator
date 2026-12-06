import { Link } from 'react-router-dom'
import SkillActionMenu from './SkillActionMenu'
import SkillProficiencyMeter from './SkillProficiencyMeter'
import { getProficiencyDefinition, getSkillCategory } from './skillDefinitions.js'
import { getSkillAssessmentStatus, getSkillProficiency } from './skillModel.js'
import { skillAssessmentLabels } from './skillAssessmentProfile.js'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export default function SkillCard({ skill, onEdit, onRemove, assessmentActions, readOnly }) {
  const { level, source } = getSkillProficiency(skill)
  const category = getSkillCategory(skill.category)
  const CategoryIcon = category?.icon
  const activity = skill.assessmentActivity
  const selfReported = getProficiencyDefinition(skill.proficiency)?.label
  const actions = assessmentActions?.(skill) ?? []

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
        <p><strong>{level ?? 'Proficiency not set'}</strong>{source && <span>{source}</span>}</p>
        {activity && source === 'Assessed' && <p><strong>{selfReported ?? 'Not set'}</strong><span>Self-reported</span></p>}
        {level && <SkillProficiencyMeter level={level} />}
      </div>

      <div className="skill-profile__assessment-status">
        <p>{activity ? skillAssessmentLabels[activity.status] : getSkillAssessmentStatus(skill)}</p>
        {activity?.status === 'invalid' && <p>The saved evaluation is invalid.</p>}
        {activity?.evaluationDate && <p>Latest evaluation <time dateTime={activity.evaluationDate}>
          {dateFormat.format(new Date(activity.evaluationDate))}
        </time></p>}
        {actions.length > 0 && <div className="skill-profile__assessment-actions">
          {actions.map(({ label, to, onClick, disabled }) => to ? (
            <Link key={label} className="skill-profile__back" to={to} aria-label={`${label} for ${skill.name}`}>{label}</Link>
          ) : (
            <button key={label} className="skill-profile__back" type="button" onClick={onClick}
              aria-label={`${label} for ${skill.name}`} disabled={disabled}>{label}</button>
          ))}
        </div>}
      </div>

      {!readOnly && <SkillActionMenu skill={skill} onEdit={onEdit} onRemove={onRemove} />}
    </li>
  )
}
