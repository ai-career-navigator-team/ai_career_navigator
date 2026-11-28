import { getSkillCategory, getProficiencyDefinition } from './skillDefinitions.js'

/** @typedef {ReturnType<typeof buildAIInsightsInput>} AIInsightsInput */

export function buildAIInsightsInput(scope, skills, careerGoal) {
  const professionalGoal = careerGoal?.trim() || null
  const collection = skills.map(skill => ({
    id: skill.id,
    name: skill.name,
    category: getSkillCategory(skill.category)?.id ?? null,
    description: skill.description?.trim() || null,
    selfReportedProficiency: getProficiencyDefinition(skill.proficiency)?.label ?? null,
    assessedProficiency: skill.assessment?.status === 'completed'
      ? getProficiencyDefinition(skill.assessment.proficiency)?.label ?? null
      : null,
    assessmentStatus: skill.assessment?.status ?? null,
  })).sort((left, right) => left.id < right.id ? -1 : Number(left.id > right.id))

  // Compare the relevant data itself, excluding storage metadata and list order.
  const skillCollectionRevision = JSON.stringify([professionalGoal, collection])
  return { scope, skills: collection, professionalGoal, skillCollectionRevision }
}

export function getAIInsightsState(input, response, { available, pending, failed, storageError }) {
  const scoped = response?.scope === input?.scope ? response : null
  const current = scoped?.skillCollectionRevision === input?.skillCollectionRevision ? scoped : null
  const result = scoped?.status === 'succeeded' ? scoped : null

  if (!input) return { state: storageError ? 'profile-unavailable' : 'profile-loading' }
  if (!input.skills.length) return { state: 'empty', result }
  if (!input.skills.some(skill => skill.name?.trim() && skill.category &&
    (skill.selfReportedProficiency || skill.assessedProficiency))) return { state: 'insufficient', result }
  if (pending || current?.status === 'pending') return { state: 'loading', result }
  if (failed || current?.status === 'failed') return { state: 'failed', result }
  if (result) return { state: current ? 'succeeded' : 'outdated', result }
  return { state: available ? 'not-generated' : 'unavailable' }
}
