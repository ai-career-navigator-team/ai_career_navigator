import { useLocale } from '../../../lib/locale'
import { getProficiencyDefinition, SKILL_PROFICIENCY_LEVELS } from './skillDefinitions.js'

export default function SkillProficiencyMeter({ level }) {
  const { t } = useLocale()
  const proficiency = getProficiencyDefinition(level)
  if (!proficiency) return null

  const levelCount = SKILL_PROFICIENCY_LEVELS.length

  return (
    <div
      className="skill-profile__segments"
      role="meter"
      aria-label={t('Proficiency','熟练程度')}
      aria-valuemin={1}
      aria-valuemax={levelCount}
      aria-valuenow={proficiency.rank}
      aria-valuetext={`${proficiency.label}, level ${proficiency.rank} of ${levelCount}`}
    >
      {SKILL_PROFICIENCY_LEVELS.map(({ rank }) => (
        <span key={rank} aria-hidden="true" data-filled={rank <= proficiency.rank} />
      ))}
    </div>
  )
}
