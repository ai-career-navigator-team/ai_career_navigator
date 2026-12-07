import { getMatchLevel } from './careerMatchUtils.js'

import {
  CAREER_MATCH_API_VERSION,
  CareerMatchApiError
} from './careerMatchApiContract.js'

const DIMENSIONS = [
  'skills',
  'personality',
  'interests',
  'careerGoals'
]

const CAREER_ICONS = new Set([
  'lightbulb', 'bot', 'palette', 'code',
  'database', 'brain', 'chart', 'briefcase',
  'checklist', 'shield', 'cloud', 'settings',
  'dollar', 'megaphone', 'building', 'shapes',
  'search', 'workflow', 'file', 'leaf'
])

function invalidResponse() {
  throw new CareerMatchApiError('INVALID_RESPONSE')
}

function isRecord(value) {
  return value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
}

function requiredText(value) {
  if (typeof value !== 'string' || !value.trim()) {
    invalidResponse()
  }

  return value.trim()
}

function optionalText(value) {
  return typeof value === 'string' ? value.trim() : ''
}

export function normalizeCompatibilityScore(value) {
  return getMatchLevel(value) ? value : null
}

function normalizeKeywords(value) {
  if (!Array.isArray(value)) return []

  return [...new Set(
    value
      .filter(item => typeof item === 'string')
      .map(item => item.trim())
      .filter(Boolean)
  )]
}

function normalizeBreakdown(value, source) {
  return Object.fromEntries(
    DIMENSIONS.map(key => [
      key,
      source === 'connected'
        ? normalizeCompatibilityScore(value?.[key])
        : null
    ])
  )
}

export function normalizeCareerMatch(career, source) {
  if (!isRecord(career)) invalidResponse()

  if (!['demonstration', 'connected'].includes(source)) {
    invalidResponse()
  }

  const rawScore = source === 'connected'
    ? career.compatibilityPercent
    : career.demoCompatibilityPercent

  const score = normalizeCompatibilityScore(rawScore)

  return {
    id: requiredText(career.id),
    name: requiredText(career.name),
    category: requiredText(career.category),
    description: optionalText(career.description),
    keywords: normalizeKeywords(career.keywords),
    icon: CAREER_ICONS.has(career.icon)
      ? career.icon
      : 'briefcase',
    compatibilityPercent: score,

    // Compatibility adapter for the existing frontend.
    demoCompatibilityPercent: score,

    matchBreakdown: normalizeBreakdown(
      career.matchBreakdown,
      source
    )
  }
}

export function normalizeCareerMatchResponse(response) {
  if (
    !isRecord(response) ||
    response.schemaVersion !== CAREER_MATCH_API_VERSION ||
    !['demonstration', 'connected'].includes(response.source) ||
    !Array.isArray(response.matches)
  ) {
    invalidResponse()
  }

  const source = response.source
  const matches = response.matches.map(career =>
    normalizeCareerMatch(career, source)
  )

  if (new Set(matches.map(career => career.id)).size !== matches.length) {
    invalidResponse()
  }

  const result = {
    schemaVersion: CAREER_MATCH_API_VERSION,
    source,
    matches
  }

  for (const key of [
    'profileComplete',
    'careerTestCompleted',
    'skillsAvailable'
  ]) {
    if (typeof response[key] === 'boolean') {
      result[key] = response[key]
    }
  }

  if (source === 'connected') {
    result.id = requiredText(response.id)

    if (
      typeof response.generatedAt !== 'string' ||
      !Number.isFinite(Date.parse(response.generatedAt))
    ) {
      invalidResponse()
    }

    result.generatedAt = new Date(
      response.generatedAt
    ).toISOString()
  }

  return result
}
