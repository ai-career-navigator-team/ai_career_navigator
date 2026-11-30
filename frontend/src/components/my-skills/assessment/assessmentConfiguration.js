export const ASSESSMENT_CONFIGURATION_VERSION = 1

// Estimated minutes per question, rounded up once for the full assessment.
export const ASSESSMENT_TYPES = Object.freeze([
  { id: 'knowledge', label: 'Knowledge Assessment', description: 'Focus on concepts and terminology.', minutesPerQuestion: 1 },
  { id: 'practical', label: 'Practical Assessment', description: 'Focus on applying the skill to tasks.', minutesPerQuestion: 3 },
  { id: 'scenario', label: 'Scenario-Based Assessment', description: 'Focus on decisions in realistic situations.', minutesPerQuestion: 2 },
  { id: 'mixed', label: 'Mixed Assessment', description: 'Combine concepts, tasks, and scenarios.', minutesPerQuestion: 1.5 },
])

export const ASSESSMENT_DIFFICULTIES = Object.freeze(['Adaptive', 'Beginner', 'Intermediate', 'Advanced', 'Expert'])
export const ASSESSMENT_QUESTION_COUNTS = Object.freeze([3, 5, 8])
const legacyQuestionCounts = [10, 15, 20, 30]

export const DEFAULT_ASSESSMENT_PREFERENCES = Object.freeze({
  type: 'mixed',
  difficulty: 'Adaptive',
  questionCount: 5,
})

export function getAssessmentType(id) {
  return ASSESSMENT_TYPES.find(type => type.id === id)
}

export function createAssessmentConfiguration(skillId, preferences, updatedAt = new Date().toISOString()) {
  const { type, difficulty, questionCount } = preferences ?? {}
  const definition = getAssessmentType(type)
  if (typeof skillId !== 'string' || !skillId.trim() || !definition ||
      !ASSESSMENT_DIFFICULTIES.includes(difficulty) || !ASSESSMENT_QUESTION_COUNTS.includes(questionCount) ||
      typeof updatedAt !== 'string' || !Number.isFinite(Date.parse(updatedAt))) return null

  return {
    version: ASSESSMENT_CONFIGURATION_VERSION,
    skillId,
    type,
    difficulty,
    questionCount,
    estimatedMinutes: Math.ceil(definition.minutesPerQuestion * questionCount),
    updatedAt,
  }
}

export function restoreAssessmentConfiguration(skillId, draft) {
  if (draft?.version !== ASSESSMENT_CONFIGURATION_VERSION || draft.skillId !== skillId ||
      typeof draft.updatedAt !== 'string') return null

  // Older drafts had larger counts. Preserve their other preferences under the new API limit.
  const questionCount = legacyQuestionCounts.includes(draft.questionCount)
    ? ASSESSMENT_QUESTION_COUNTS.at(-1) : draft.questionCount
  return createAssessmentConfiguration(skillId, { ...draft, questionCount }, draft.updatedAt)
}
