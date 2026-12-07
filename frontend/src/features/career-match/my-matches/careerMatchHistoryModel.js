import { getCareerMatchStats, getMatchLevel } from './careerMatchUtils.js'

export const MATCH_HISTORY_SCHEMA_VERSION = 1

function normalizeScore(score) {
  return getMatchLevel(score) ? score : null
}

function normalizeCareer(career) {
  if (
    !career ||
    typeof career.id !== 'string' ||
    !career.id.trim() ||
    typeof career.name !== 'string' ||
    !career.name.trim()
  ) {
    throw new Error('Invalid historical career.')
  }

  const breakdown = career.matchBreakdown ?? {}

  return {
    id: career.id,
    name: career.name,
    category: typeof career.category === 'string'
      ? career.category
      : '',
    description: typeof career.description === 'string'
      ? career.description
      : '',
    keywords: Array.isArray(career.keywords)
      ? career.keywords.filter(value => typeof value === 'string')
      : [],
    demoCompatibilityPercent: normalizeScore(
      career.demoCompatibilityPercent
    ),
    matchBreakdown: {
      skills: normalizeScore(breakdown.skills),
      personality: normalizeScore(breakdown.personality),
      interests: normalizeScore(breakdown.interests),
      careerGoals: normalizeScore(breakdown.careerGoals)
    }
  }
}

export function createMatchHistorySnapshot({
  id,
  generatedAt,
  source,
  matches
}) {
  if (source !== 'connected') {
    throw new Error('Only connected results can be recorded.')
  }

  if (typeof id !== 'string' || !id.trim()) {
    throw new Error('Invalid history identifier.')
  }

  if (
    typeof generatedAt !== 'string' ||
    !Number.isFinite(Date.parse(generatedAt))
  ) {
    throw new Error('Invalid generation date.')
  }

  if (!Array.isArray(matches)) {
    throw new Error('Invalid match history results.')
  }

  const careers = matches.map(normalizeCareer)
  const ids = new Set(careers.map(career => career.id))

  if (ids.size !== careers.length) {
    throw new Error('Duplicate historical career identifiers.')
  }

  const stats = getCareerMatchStats(careers, [])

  return {
    id,
    schemaVersion: MATCH_HISTORY_SCHEMA_VERSION,
    generatedAt: new Date(generatedAt).toISOString(),
    source,
    totalMatches: stats.totalMatches,
    strongMatches: stats.strongMatches,
    bestMatch: stats.bestMatch,
    averageCompatibility: stats.averageCompatibility,
    matches: careers
  }
}
