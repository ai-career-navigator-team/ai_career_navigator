import { SKILL_PROFICIENCY_LEVELS } from './skillModel.js'

export default function SkillProficiencyMeter({ level }) {
  const score = SKILL_PROFICIENCY_LEVELS.indexOf(level) + 1
  const levelCount = SKILL_PROFICIENCY_LEVELS.length

  return (
    <div
      className="skill-profile__segments"
      role="meter"
      aria-label="Proficiency"
      aria-valuemin={1}
      aria-valuemax={levelCount}
      aria-valuenow={score}
      aria-valuetext={`${level}, level ${score} of ${levelCount}`}
    >
      {SKILL_PROFICIENCY_LEVELS.map((proficiency, index) => (
        <span key={proficiency} aria-hidden="true" data-filled={index < score} />
      ))}
    </div>
  )
}
