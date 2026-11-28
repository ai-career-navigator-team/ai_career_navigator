/** @typedef {'Beginner' | 'Intermediate' | 'Advanced' | 'Expert'} SkillProficiency */
/** @typedef {{ status: 'in-progress' | 'completed' }} SkillAssessment */

/**
 * @typedef {object} Skill
 * @property {string} id
 * @property {string} name
 * @property {string} category
 * @property {SkillProficiency | null} proficiency
 * @property {SkillAssessment | null} assessment Null until a skill assessment is started.
 */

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

    if (skill.proficiency === 'Advanced' || skill.proficiency === 'Expert') {
      statistics.advanced += 1
    }
  }

  return statistics
}
