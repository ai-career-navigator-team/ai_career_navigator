import {
  createMatchHistorySnapshot
} from './careerMatchHistoryModel.js'

import {
  getMatchLevel
} from './careerMatchUtils.js'

export const MAX_HISTORY_SELECTION = 2

const DIMENSIONS = [
  'skills',
  'personality',
  'interests',
  'careerGoals'
]

export function toggleHistorySelection(selectedIds, id, records) {
  const availableIds = new Set(records.map(record => record.id))
  const selection = [...new Set(selectedIds)]
    .filter(value => availableIds.has(value))
    .slice(0, MAX_HISTORY_SELECTION)

  if (!availableIds.has(id)) {
    return { ids: selection, reason: 'invalid-history' }
  }

  if (selection.includes(id)) {
    return {
      ids: selection.filter(value => value !== id),
      reason: 'removed'
    }
  }

  if (selection.length >= MAX_HISTORY_SELECTION) {
    return { ids: selection, reason: 'selection-limit' }
  }

  return {
    ids: [...selection, id],
    reason: 'added'
  }
}

export function getScoreDifference(previous, current) {
  if (!getMatchLevel(previous) || !getMatchLevel(current)) {
    return null
  }

  return Math.round((current - previous) * 100) / 100
}

export function compareMatchHistory(first, second) {
  const a = createMatchHistorySnapshot(first)
  const b = createMatchHistorySnapshot(second)

  if (a.id === b.id) {
    throw new Error('Select two different historical results.')
  }

  const firstTime = Date.parse(a.generatedAt)
  const secondTime = Date.parse(b.generatedAt)

  if (firstTime === secondTime) {
    throw new Error('The generation order cannot be determined.')
  }

  const [previous, current] = firstTime < secondTime
    ? [a, b]
    : [b, a]

  const previousById = new Map(
    previous.matches.map(career => [career.id, career])
  )

  const currentById = new Map(
    current.matches.map(career => [career.id, career])
  )

  const sharedCareers = current.matches
    .filter(career => previousById.has(career.id))
    .map(career => {
      const oldCareer = previousById.get(career.id)

      return {
        id: career.id,
        name: career.name,
        previousScore: oldCareer.demoCompatibilityPercent,
        currentScore: career.demoCompatibilityPercent,
        difference: getScoreDifference(
          oldCareer.demoCompatibilityPercent,
          career.demoCompatibilityPercent
        ),
        dimensions: DIMENSIONS.map(key => ({
          key,
          previousScore: oldCareer.matchBreakdown[key],
          currentScore: career.matchBreakdown[key],
          difference: getScoreDifference(
            oldCareer.matchBreakdown[key],
            career.matchBreakdown[key]
          )
        }))
      }
    })

  const newCareers = current.matches.filter(
    career => !previousById.has(career.id)
  )

  const removedCareers = previous.matches.filter(
    career => !currentById.has(career.id)
  )

  return {
    previous,
    current,
    averageDifference: getScoreDifference(
      previous.averageCompatibility,
      current.averageCompatibility
    ),
    totalDifference:
      current.totalMatches - previous.totalMatches,
    strongDifference:
      current.strongMatches - previous.strongMatches,
    sharedCareers,
    newCareers,
    removedCareers,
    improvedCount: sharedCareers.filter(
      career => career.difference !== null && career.difference > 0
    ).length,
    declinedCount: sharedCareers.filter(
      career => career.difference !== null && career.difference < 0
    ).length,
    unchangedCount: sharedCareers.filter(
      career => career.difference === 0
    ).length,
    unavailableCount: sharedCareers.filter(
      career => career.difference === null
    ).length
  }
}

export function resolveHistoryComparison(selectedIds, records) {
  if (
    selectedIds.length !== 2 ||
    new Set(selectedIds).size !== 2
  ) {
    return null
  }

  const selected = selectedIds.map(
    id => records.find(record => record.id === id)
  )

  if (selected.some(record => !record)) {
    return null
  }

  return compareMatchHistory(selected[0], selected[1])
}
