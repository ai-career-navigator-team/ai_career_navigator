export const analysisCareerLevels = [
  { id: 'student', label: 'Student' },
  { id: 'fresh_graduate', label: 'Fresh Graduate' },
  { id: 'entry_level', label: 'Entry Level' },
  { id: 'mid_level', label: 'Mid Level' },
  { id: 'senior_level', label: 'Senior Level' },
  { id: 'executive', label: 'Executive' }
]

const careerLevelIds = new Set(analysisCareerLevels.map(({ id }) => id))
const jobTitleMessage = 'Please enter a job title of 120 characters or fewer.'
const careerLevelMessage = 'Please select your career level.'
const optionalFields = ['jobTitle', 'industry', 'specialization', 'customIndustry', 'customSpecialization', 'targetMarket']

export function validateAnalysisSettings(settings) {
  const errors = {}
  const { jobTitle, careerLevel } = settings

  if (jobTitle != null && (typeof jobTitle !== 'string' || Array.from(jobTitle.trim()).length > 120)) {
    errors.jobTitle = { code: 'invalid', message: jobTitleMessage }
  }

  if (careerLevel == null || careerLevel === '') {
    errors.careerLevel = { code: 'required', message: careerLevelMessage }
  } else if (!careerLevelIds.has(careerLevel)) {
    errors.careerLevel = { code: 'invalid', message: careerLevelMessage }
  }

  for (const field of optionalFields.slice(1)) {
    if (settings[field] != null && typeof settings[field] !== 'string') {
      errors[field] = { code: 'invalid', message: 'Please review this setting.' }
    }
  }

  return errors
}

export function normalizeAnalysisSettings(settings) {
  if (Object.keys(validateAnalysisSettings(settings)).length) return null

  const optional = Object.fromEntries(optionalFields.map(field => [field, settings[field]?.trim() || null]))
  return { ...optional, careerLevel: settings.careerLevel }
}
