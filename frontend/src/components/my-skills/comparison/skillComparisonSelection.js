import { getProficiencyDefinition } from '../profile/skillDefinitions.js'
import { getSkillProficiency } from '../profile/skillModel.js'

const comparisonTypes = Object.freeze({
  'skill-vs-skill': Object.freeze({ title: 'Skill vs Skill', min: 2, max: Infinity }),
  'current-vs-target': Object.freeze({ title: 'Current vs Target Level', min: 1, max: 1 }),
  'self-reported-vs-assessed': Object.freeze({
    title: 'Self-Reported vs Assessed', min: 1, max: Infinity, requiresAssessment: true,
  }),
})

export function getComparisonType(type) {
  return typeof type === 'string' && Object.hasOwn(comparisonTypes, type) ? comparisonTypes[type] : null
}

export function isComparisonSkillEligible(skill, type) {
  const configuration = getComparisonType(type)
  if (!configuration || typeof skill?.id !== 'string' || !skill.id.trim() ||
      typeof skill.name !== 'string' || !skill.name.trim()) return false

  const { level, source } = getSkillProficiency(skill)
  if (!configuration.requiresAssessment) return Boolean(level)

  const activity = skill.assessmentActivity
  return Boolean(level && source === 'Assessed' && activity?.resultId &&
    activity.status !== 'loading' &&
    getProficiencyDefinition(skill.proficiency))
}

export function reconcileComparisonSelection(selectedIds, skills, type) {
  const configuration = getComparisonType(type)
  if (!configuration || !Array.isArray(selectedIds) || !Array.isArray(skills)) return []

  const eligibleIds = new Set(skills.filter(skill => isComparisonSkillEligible(skill, type)).map(skill => skill.id))
  return [...new Set(selectedIds)].filter(id => eligibleIds.has(id)).slice(0, configuration.max)
}

export function toggleComparisonSkill(selectedIds, skillId, skills, type) {
  const configuration = getComparisonType(type)
  const selection = reconcileComparisonSelection(selectedIds, skills, type)
  const skill = Array.isArray(skills) && skills.find(item => item?.id === skillId)
  if (!configuration || !isComparisonSkillEligible(skill, type)) return selection
  if (selection.includes(skillId)) return selection.filter(id => id !== skillId)
  return configuration.max === 1 ? [skillId] : [...selection, skillId]
}

export function canContinueComparison(selectedIds, skills, type) {
  const configuration = getComparisonType(type)
  if (!configuration || !Array.isArray(selectedIds)) return false

  const selection = reconcileComparisonSelection(selectedIds, skills, type)
  return selection.length === selectedIds.length && selection.length >= configuration.min
}
