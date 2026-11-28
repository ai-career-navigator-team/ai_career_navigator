export const SKILL_PROFICIENCY_LEVELS = Object.freeze(
  /** @type {const} */ (['Beginner', 'Elementary', 'Intermediate', 'Advanced', 'Expert'])
)

export const SKILL_CATEGORIES = Object.freeze(
  /** @type {const} */ ([
    'Technical Skills', 'Soft Skills', 'Digital Skills', 'Language Skills',
    'Management Skills', 'Creative Skills', 'Other',
  ])
)

/** @typedef {typeof SKILL_PROFICIENCY_LEVELS[number]} SkillProficiency */
/** @typedef {{ status: 'in-progress' } | { status: 'completed', proficiency?: SkillProficiency }} SkillAssessment */

/**
 * @typedef {object} Skill
 * @property {string} id
 * @property {string} name
 * @property {typeof SKILL_CATEGORIES[number]} category
 * @property {SkillProficiency | null} proficiency Self-reported level.
 * @property {SkillAssessment | null} assessment Null until a skill assessment is started.
 * @property {string} [description]
 */

function normalizeSkillName(name) {
  return name.trim().replace(/\s+/g, ' ')
}

export function skillNameKey(name) {
  return normalizeSkillName(name).toLowerCase()
}

export function hasSkillName(skills, name, excludedId) {
  const key = skillNameKey(name)
  return skills.some(skill => (excludedId === undefined || skill.id !== excludedId) && skillNameKey(skill.name) === key)
}

export function validateSkillForm(fields, skills, currentSkill = null) {
  const values = {
    name: normalizeSkillName(fields.name),
    category: fields.category.trim(),
    proficiency: fields.proficiency.trim(),
    description: fields.description.trim(),
  }
  const errors = {}

  if (!values.name) {
    errors.name = 'Enter a skill name.'
  } else if (currentSkill?.assessment && skillNameKey(currentSkill.name) !== skillNameKey(values.name)) {
    errors.name = 'Keep the original skill name to preserve its assessment.'
  } else if (hasSkillName(skills, values.name, currentSkill?.id)) {
    errors.name = 'This skill is already on your list.'
  }

  if (!SKILL_CATEGORIES.includes(values.category)) {
    errors.category = 'Choose a category.'
  }
  if (!SKILL_PROFICIENCY_LEVELS.includes(values.proficiency)) {
    errors.proficiency = 'Choose a proficiency level.'
  }

  return { values, errors }
}

export function createSelfReportedSkill(fields) {
  return { ...fields, id: crypto.randomUUID(), assessment: null }
}

export function updateSkill(skills, id, fields) {
  const currentSkill = skills.find(skill => skill.id === id)
  if (!currentSkill) return skills

  const { values, errors } = validateSkillForm(fields, skills, currentSkill)
  if (Object.keys(errors).length) return skills

  return skills.map(skill => skill.id === id ? { ...skill, ...values } : skill)
}

/** @param {Skill} skill */
export function isSkillAssessed(skill) {
  return skill.assessment?.status === 'completed'
}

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
    if (isSkillAssessed(skill)) {
      statistics.assessed += 1
    }

    const { level } = getSkillProficiency(skill)
    if (level === 'Advanced' || level === 'Expert') {
      statistics.advanced += 1
    }
  }

  return statistics
}
