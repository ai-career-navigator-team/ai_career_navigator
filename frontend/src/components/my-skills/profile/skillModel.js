import { getProficiencyDefinition, getSkillCategory } from './skillDefinitions.js'

/** @typedef {typeof import('./skillDefinitions.js').SKILL_PROFICIENCY_LEVELS[number]['label']} SkillProficiency */
/** @typedef {{ status: 'in-progress' } | { status: 'completed', proficiency?: SkillProficiency }} SkillAssessment */

/**
 * @typedef {object} Skill
 * @property {string} id
 * @property {string} name
 * @property {string} category Category ID. Earlier records may contain a display label.
 * @property {SkillProficiency | null} proficiency Self-reported level.
 * @property {SkillAssessment | null} assessment Null until a skill assessment is started.
 * @property {string} [description]
 * @property {string} [createdAt]
 * @property {string} [updatedAt]
 * @property {number} [revision]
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
    name: normalizeSkillName(fields.name ?? ''),
    category: getSkillCategory(fields.category)?.id ?? null,
    proficiency: getProficiencyDefinition(fields.proficiency)?.label ?? null,
    description: fields.description?.trim() ?? '',
  }
  const errors = {}

  if (!values.name) {
    errors.name = 'Enter a skill name.'
  } else if (currentSkill?.assessment && skillNameKey(currentSkill.name) !== skillNameKey(values.name)) {
    errors.name = 'Keep the original skill name to preserve its assessment.'
  } else if (hasSkillName(skills, values.name, currentSkill?.id)) {
    errors.name = 'This skill is already on your list.'
  }

  if (!values.category) {
    errors.category = 'Choose a category.'
  }
  if (fields.proficiency && !values.proficiency) {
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

export function getSkillAssessmentStatus(skill) {
  if (isSkillAssessed(skill)) return 'Assessment completed'
  if (skill.assessment?.status === 'in-progress') return 'Assessment in progress'
  return 'Not assessed'
}

/** @param {Skill} skill */
function resolveEffectiveProficiency(skill) {
  const assessed = isSkillAssessed(skill) ? getProficiencyDefinition(skill.assessment.proficiency) : null
  if (assessed) return { definition: assessed, source: 'Assessed' }

  const definition = getProficiencyDefinition(skill.proficiency)
  return { definition, source: definition ? 'Self-reported' : null }
}

/** @param {Skill} skill */
export function getSkillProficiency(skill) {
  const { definition, source } = resolveEffectiveProficiency(skill)
  return { level: definition?.label ?? null, source }
}

/** @param {Skill} skill */
export function getEffectiveProficiencyRank(skill) {
  return resolveEffectiveProficiency(skill).definition?.rank ?? 0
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

    if (getEffectiveProficiencyRank(skill) >= 4) {
      statistics.advanced += 1
    }
  }

  return statistics
}
