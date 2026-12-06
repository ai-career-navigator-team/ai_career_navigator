import { EVIDENCE_CERTAINTY as C, EVIDENCE_TYPE as E } from './models.js'
import { validateAnalyzerUrl } from '../opportunityAnalyzerConfiguration.js'
import {
  isSectionCategory, OVERVIEW_FIELDS, REQUIREMENT_CATEGORIES, REQUIREMENT_IMPORTANCE
} from './sectionRelevance.js'

export const OVERVIEW_SCHEMA_VERSION = 1
export const REQUIREMENTS_SCHEMA_VERSION = 1

export const CLAIM_PROVENANCE = Object.freeze({
  user_metadata: 'User-provided metadata',
  explicit_source: 'Explicit source statement',
  inferred: 'Inferred from evidence',
  provider_finding: 'Unverified provider finding'
})

const currencies = new Set(Intl.supportedValuesOf('currency'))
const periods = new Set(['hour', 'day', 'week', 'month', 'year', 'one_time'])
const fieldDate = new Set(['startDate', 'endDate', 'deadline'])
const fieldAmount = new Set(['compensation', 'funding', 'tuition', 'expenses', 'prizes'])
const fieldList = new Set(['languages', 'institutions'])

const isRecord = value => value !== null && typeof value === 'object' &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const hasOnly = (value, keys) => isRecord(value) && Object.keys(value).every(key => keys.includes(key))
const isText = value => typeof value === 'string' && value.length <= 10_000 &&
  value.trim().length > 0 && !/<\s*\/?[a-z!][^>]*>/iu.test(value) &&
  !/\p{Cc}/u.test(value.replace(/[\t\n\r]/g, ''))
const listOf = (value, predicate, max = 100) =>
  Array.isArray(value) && value.length <= max && Array.from(value).every(predicate)
const optional = (value, validate) => value === undefined || validate(value)
const nonNegative = value => Number.isFinite(value) && value >= 0
const isUrl = value => isText(value) && validateAnalyzerUrl(value).validatedUrl !== null

function isDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function isAmount(value) {
  return hasOnly(value, ['min', 'max', 'currency', 'period']) &&
    (value.min !== undefined || value.max !== undefined) &&
    optional(value.min, nonNegative) && optional(value.max, nonNegative) &&
    (value.min === undefined || value.max === undefined || value.min <= value.max) &&
    optional(value.currency, currency => currencies.has(currency)) &&
    optional(value.period, period => periods.has(period))
}

function isSourceOrApplication(value, field) {
  const keys = field === 'source' ? ['label', 'url'] : ['method', 'instructions', 'url']
  return hasOnly(value, keys) && Object.keys(value).length > 0 &&
    Object.entries(value).every(([key, detail]) => key === 'url' ? isUrl(detail) : isText(detail))
}

function validateAttribution(claim, evidence) {
  const { provenance, certainty, evidenceRefs } = claim
  if (!Object.hasOwn(CLAIM_PROVENANCE, provenance) ||
    !listOf(evidenceRefs, index => Number.isInteger(index) && index >= 0 && index < evidence.length, 30) ||
    new Set(evidenceRefs).size !== evidenceRefs.length) return false

  const cited = evidenceRefs.map(index => evidence[index])
  switch (provenance) {
    case 'user_metadata':
      return certainty === C.EXPLICIT && cited.length > 0 &&
        cited.every(item => item?.type === E.USER_METADATA && item.certainty === C.EXPLICIT)
    case 'explicit_source':
      return certainty === C.EXPLICIT && cited.length > 0 &&
        cited.every(item => item?.type === E.DESCRIPTION && item.certainty === C.EXPLICIT)
    case 'inferred':
      return certainty === C.INFERRED && cited.length > 0 &&
        cited.every(item => item?.type === E.DESCRIPTION || item?.type === E.USER_METADATA)
    case 'provider_finding':
      return certainty === C.UNVERIFIED &&
        cited.every(item => [E.PROVIDER_FINDING, E.UNKNOWN].includes(item?.type))
  }
}

function validateOverviewClaim(claim, field, evidence) {
  if (!hasOnly(claim, ['value', 'wording', 'provenance', 'certainty', 'evidenceRefs']) ||
    !optional(claim.wording, isText) || !validateAttribution(claim, evidence)) return false

  const { value } = claim
  if (value === null) return isText(claim.wording)
  if (fieldDate.has(field)) return isDateOnly(value) && claim.certainty === C.EXPLICIT
  if (fieldAmount.has(field)) return isAmount(value) && claim.certainty === C.EXPLICIT
  if (fieldList.has(field)) return listOf(value, isText, 30) && value.length > 0
  if (field === 'source' || field === 'application') return isSourceOrApplication(value, field)
  return isText(value)
}

export function validateOverviewPayload(data, evidence, category) {
  return hasOnly(data, ['schemaVersion', 'category', 'fields', 'missingInformation']) &&
    data.schemaVersion === OVERVIEW_SCHEMA_VERSION &&
    isSectionCategory(data.category) && data.category === category &&
    isRecord(data.fields) &&
    Object.entries(data.fields).every(([field, claims]) => Object.hasOwn(OVERVIEW_FIELDS, field) &&
      listOf(claims, claim => validateOverviewClaim(claim, field, evidence), 10)) &&
    optional(data.missingInformation, entries => listOf(entries, isText))
}

function validateRequirementDetails(details) {
  const textKeys = ['level', 'discipline', 'document', 'proficiency']
  return hasOnly(details, [...textKeys, 'minimumYears', 'maximumYears', 'quantity', 'deadline']) &&
    textKeys.every(key => optional(details[key], isText)) &&
    optional(details.deadline, isDateOnly) &&
    optional(details.quantity, value => Number.isSafeInteger(value) && value > 0) &&
    optional(details.minimumYears, nonNegative) && optional(details.maximumYears, nonNegative) &&
    (details.minimumYears === undefined || details.maximumYears === undefined ||
      details.minimumYears <= details.maximumYears)
}

function validateRequirement(item, evidence) {
  return hasOnly(item, ['id', 'category', 'description', 'importance', 'provenance', 'certainty', 'evidenceRefs', 'details']) &&
    typeof item.id === 'string' && /^[a-z0-9][a-z0-9_-]{0,79}$/i.test(item.id) &&
    Object.hasOwn(REQUIREMENT_CATEGORIES, item.category) && isText(item.description) &&
    Object.hasOwn(REQUIREMENT_IMPORTANCE, item.importance) &&
    (item.importance === 'unspecified' || item.provenance === 'explicit_source') &&
    validateAttribution(item, evidence) && optional(item.details, validateRequirementDetails)
}

export function validateRequirementsPayload(data, evidence) {
  return hasOnly(data, ['schemaVersion', 'items', 'missingInformation']) &&
    data.schemaVersion === REQUIREMENTS_SCHEMA_VERSION &&
    listOf(data.items, item => validateRequirement(item, evidence), 300) &&
    new Set(data.items.map(item => item.id)).size === data.items.length &&
    optional(data.missingInformation, entries => listOf(entries, isText))
}

export function validateTypedSection(id, data, evidence, category) {
  if (id === 'overview') return validateOverviewPayload(data, evidence, category)
  if (id === 'requirements') return validateRequirementsPayload(data, evidence)
  return true
}
