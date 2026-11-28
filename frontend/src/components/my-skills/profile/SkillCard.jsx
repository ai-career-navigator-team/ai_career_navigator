import SkillProficiencyMeter from './SkillProficiencyMeter'
import { getSkillProficiency } from './skillModel.js'

const assessmentLabels = {
  'in-progress': 'Assessment in progress',
  completed: 'Assessment completed',
}

/** @param {{ skill: import('./skillModel.js').Skill }} props */
export default function SkillCard({ skill }) {
  const { level, source } = getSkillProficiency(skill)
  const assessmentStatus = assessmentLabels[skill.assessment?.status] ?? 'Not assessed'

  return (
    <li className="skill-profile__skill-card">
      <div>
        <h3>{skill.name}</h3>
        <p className="skill-profile__skill-detail">{skill.category}</p>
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

      <div className="skill-profile__actions">
        <button type="button" aria-label={`Edit ${skill.name}`} disabled>Edit</button>
        <button type="button" aria-label={`Remove ${skill.name}`} disabled>Remove</button>
      </div>
    </li>
  )
}
