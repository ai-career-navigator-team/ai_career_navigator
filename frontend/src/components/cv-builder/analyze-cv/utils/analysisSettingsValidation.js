import { getAnalysisMarket } from '../input/analysisMarketCatalog.js'
import { isKnownIndustry, isKnownSpecialization } from '../input/industryCatalog.js'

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
const optionalFields = ['jobTitle', 'industry', 'specialization', 'targetMarket']

const hasValue = value => value != null && value !== ''
const isTooLong = text => Array.from(text.trim()).length > 120

function validateCustom(value, active, noun) {
  if (value != null && typeof value !== 'string') return 'Please review this setting.'
  if (!active) return value?.trim() ? 'Please clear the inactive custom value.' : undefined
  if (!value?.trim()) return `Please enter your ${noun}.`
  if (isTooLong(value)) return `Please enter ${noun === 'industry' ? 'an' : 'a'} ${noun} name of 120 characters or fewer.`
}

export function validateAnalysisSettings(settings) {
  const errors = {}
  const { jobTitle, careerLevel, industry, specialization } = settings

  if (jobTitle != null && (typeof jobTitle !== 'string' || isTooLong(jobTitle))) {
    errors.jobTitle = { code: 'invalid', message: jobTitleMessage }
  }

  if (careerLevel == null || careerLevel === '') {
    errors.careerLevel = { code: 'required', message: careerLevelMessage }
  } else if (!careerLevelIds.has(careerLevel)) {
    errors.careerLevel = { code: 'invalid', message: careerLevelMessage }
  }

  if (hasValue(industry) && !isKnownIndustry(industry)) {
    errors.industry = { code: 'invalid', message: 'Please select a valid industry.' }
  }
  if (hasValue(specialization) && !isKnownSpecialization(industry, specialization)) {
    errors.specialization = { code: 'invalid', message: 'Please select a specialization for this industry.' }
  }

  const customIndustryError = validateCustom(settings.customIndustry, industry === 'custom', 'industry')
  const customSpecializationError = validateCustom(settings.customSpecialization, specialization === 'custom', 'specialization')
  if (customIndustryError) errors.customIndustry = { code: 'invalid', message: customIndustryError }
  if (customSpecializationError) errors.customSpecialization = { code: 'invalid', message: customSpecializationError }

  if (hasValue(settings.targetMarket) && !getAnalysisMarket(settings.targetMarket)) {
    errors.targetMarket = { code: 'invalid', message: 'Please select a supported country or region.' }
  }

  return errors
}

export function normalizeAnalysisSettings(settings) {
  if (Object.keys(validateAnalysisSettings(settings)).length) return null

  const optional = Object.fromEntries(optionalFields.map(field => [field, settings[field]?.trim() || null]))
  return {
    ...optional,
    careerLevel: settings.careerLevel,
    ...(settings.industry === 'custom' && { customIndustry: settings.customIndustry.trim() }),
    ...(settings.specialization === 'custom' && { customSpecialization: settings.customSpecialization.trim() })
  }
}
