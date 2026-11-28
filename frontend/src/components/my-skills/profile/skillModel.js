export const SKILL_PROFICIENCY_LEVELS = Object.freeze(
  /** @type {const} */ (['Beginner', 'Elementary', 'Intermediate', 'Advanced', 'Expert'])
)

/** @typedef {typeof SKILL_PROFICIENCY_LEVELS[number]} SkillProficiency */
/** @typedef {{ status: 'in-progress' } | { status: 'completed', proficiency?: SkillProficiency }} SkillAssessment */

/**
 * @typedef {object} Skill
 * @property {string} id
 * @property {string} name
 * @property {string} category
 * @property {SkillProficiency | null} proficiency Self-reported level.
 * @property {SkillAssessment | null} assessment Null until a skill assessment is started.
 */

/** @param {Skill} skill */
export function getSkillProficiency(skill) {
  if (skill.assessment?.status === 'completed' && skill.assessment.proficiency) {
    return { level: skill.assessment.proficiency, source: 'Assessed' }
  }

  return { level: skill.proficiency, source: skill.proficiency ? 'Self-reported' : null }
}

/**
 * @param {readonly Skill[]} skills
 * @returns {{ total: number, assessed: number, advanced: number }}
 */
export function getSkillStatistics(skills) {
  const statistics = { total: skills.length, assessed: 0, advanced: 0 }

  for (const skill of skills) {
    if (skill.assessment?.status === 'completed') {
      statistics.assessed += 1
    }

    const { level } = getSkillProficiency(skill)
    if (level === 'Advanced' || level === 'Expert') {
      statistics.advanced += 1
    }
  }

  return statistics
}
