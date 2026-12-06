export const ROADMAP_TYPES = Object.freeze({
  CAREER_PATH: 'career-path',
  CAREER_TRANSITION: 'career-transition',
  CAREER_GROWTH: 'career-growth',
  CUSTOM: 'custom-roadmap'
})

export const ROADMAP_SCHEMA_VERSION = 1

const requiredFields = {
  'career-path': ['targetCareer'],
  'career-transition': ['currentCareer', 'targetCareer'],
  'career-growth': ['currentCareer', 'currentPosition', 'targetPosition'],
  'custom-roadmap': [
    'roadmapName',
    'category',
    'mainGoal',
    'currentSituation',
    'desiredOutcome'
  ]
}

function normalizeValue(value) {
  if (typeof value === 'string') return value.trim()

  if (Array.isArray(value)) {
    return [...new Set(
      value
        .filter(item => typeof item === 'string')
        .map(item => item.trim())
        .filter(Boolean)
    )]
  }

  return value
}

export function validateRoadmapRequest(type, form) {
  const errors = {}

  if (!Object.values(ROADMAP_TYPES).includes(type)) {
    return { type: 'Unsupported roadmap type.' }
  }

  if (!form || typeof form !== 'object' || Array.isArray(form)) {
    return { form: 'Invalid roadmap setup.' }
  }

  for (const field of requiredFields[type]) {
    if (typeof form[field] !== 'string' || !form[field].trim()) {
      errors[field] = 'This field is required.'
    }
  }

  if (typeof form.timeline !== 'string' || !form.timeline.trim()) {
    errors.timeline = 'Select a timeline.'
  }

  const hours = Number(form.studyHours)

  if (!Number.isInteger(hours) || hours < 1 || hours > 80) {
    errors.studyHours = 'Enter between 1 and 80 hours per week.'
  }

  if (
    !Array.isArray(form.preferences) ||
    !form.preferences.some(
      item => typeof item === 'string' && item.trim()
    )
  ) {
    errors.preferences = 'Select at least one learning preference.'
  }

  return errors
}

export function createRoadmapRequest(type, form) {
  const errors = validateRoadmapRequest(type, form)

  if (Object.keys(errors).length > 0) {
    return {
      success: false,
      errors
    }
  }

  const setup = Object.fromEntries(
    Object.entries(form).map(
      ([key, value]) => [key, normalizeValue(value)]
    )
  )

  setup.studyHours = Number(setup.studyHours)

  return {
    success: true,
    data: {
      schemaVersion: ROADMAP_SCHEMA_VERSION,
      type,
      setup
    }
  }
}
