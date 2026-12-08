import { assessmentRepository } from '../assessment/assessmentRepository'

const sections = new Set(['goals', 'skills', 'actionPlan'])
const priorities = new Set(['unset', 'high', 'medium', 'low'])

export function createProgressKey(guidanceId, createdAt, section) {
  if (
    typeof guidanceId !== 'string' ||
    !guidanceId.trim() ||
    typeof createdAt !== 'string' ||
    !Number.isFinite(Date.parse(createdAt)) ||
    !sections.has(section)
  ) {
    throw new Error('Invalid guidance progress identity.')
  }

  return JSON.stringify([guidanceId, createdAt, section])
}

export function validateGuidanceProgress(value, section, entries) {
  if (!sections.has(section) ||
      !value || typeof value !== 'object' ||
      !Array.isArray(value.personalEntries) ||
      !Array.isArray(value.completed) ||
      !Array.isArray(value.priorities)) {
    throw new Error('Invalid guidance progress.')
  }

  const personalEntries = value.personalEntries

  if (personalEntries.length > 200 ||
      (section === 'skills' && personalEntries.length) ||
      Array.from(personalEntries).some(entry =>
        !entry ||
        typeof entry.id !== 'string' ||
        !entry.id.trim() ||
        typeof entry.title !== 'string' ||
        !entry.title.trim() ||
        entry.title.length > 200
      ) ||
      new Set(personalEntries.map(entry => entry.id)).size !== personalEntries.length) {
    throw new Error('Invalid personal entries.')
  }

  const recommendedKeys = new Set(
    entries.map(entry => `recommended:${entry.id}`)
  )

  const keys = new Set([
    ...recommendedKeys,
    ...personalEntries.map(entry => `personal:${entry.id}`)
  ])

  if (Array.from(value.completed).some(key => typeof key !== 'string') ||
      Array.from(value.priorities).some(pair =>
        !Array.isArray(pair) ||
        pair.length !== 2 ||
        typeof pair[0] !== 'string' ||
        !priorities.has(pair[1])
      )) {
    throw new Error('Invalid progress selections.')
  }

  return {
    personalEntries: personalEntries.map(({ id, title }) => ({ id, title })),
    completed: [...new Set(value.completed.filter(key => keys.has(key)))],
    priorities: section === 'skills'
      ? Array.from(new Map(value.priorities.filter(([key]) => recommendedKeys.has(key))))
      : []
  }
}

export function createGuidanceProgressStore({
  workspaceId,
  sourceAssessmentId,
  guidanceId,
  createdAt,
  section,
  entries,
  repository = assessmentRepository
}) {
  const key = createProgressKey(guidanceId, createdAt, section)

  return {
    async load(signal) {
      const plans = await repository.readGuidanceProgress(
        workspaceId, sourceAssessmentId, signal
      )

      const plan = plans.find(item => item.key === key)

      return {
        revision: plan?.revision ?? null,
        progress: validateGuidanceProgress(
          plan?.progress ?? {
            personalEntries: [],
            completed: [],
            priorities: []
          },
          section,
          entries
        )
      }
    },

    async save(progress, expectedRevision, signal) {
      return repository.writeGuidanceProgress(
        workspaceId,
        sourceAssessmentId,
        key,
        validateGuidanceProgress(progress, section, entries),
        expectedRevision,
        signal
      )
    }
  }
}
