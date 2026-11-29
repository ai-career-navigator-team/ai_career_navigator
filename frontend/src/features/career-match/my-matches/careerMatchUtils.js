const MATCH_LEVELS = [
  { value: 'strong', label: 'Strong Match', minimum: 85, maximum: 100 },
  { value: 'good', label: 'Good Match', minimum: 70, maximum: 84 },
  { value: 'moderate', label: 'Moderate Match', minimum: 50, maximum: 69 },
  { value: 'low', label: 'Low Match', minimum: 0, maximum: 49 }
]

export function getMatchLevel(score) {
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    return null
  }

  return MATCH_LEVELS.find(
    level => score >= level.minimum && score <= level.maximum
  ) ?? null
}

export function getMatchLevelLabel(score) {
  return getMatchLevel(score)?.label ?? 'Compatibility unavailable'
}

export function filterAndSortMatches(matches, filters) {
  const search = filters.search.trim().toLocaleLowerCase()

  const filtered = matches.filter(career => {
    const matchesSearch = !search || [
      career.name,
      career.category,
      ...career.keywords
    ].some(value => value.toLocaleLowerCase().includes(search))

    const matchesCategory =
      filters.category === 'all' || career.category === filters.category

    const matchLevel = getMatchLevel(career.demoCompatibilityPercent)
    const matchesLevel =
      filters.matchLevel === 'all' ||
      (filters.matchLevel === 'unavailable' && !matchLevel) ||
      matchLevel?.value === filters.matchLevel

    return matchesSearch && matchesCategory && matchesLevel
  })

  return filtered.sort((first, second) => {
    if (filters.sort === 'alphabetical') {
      return first.name.localeCompare(second.name)
    }

    const firstScore = first.demoCompatibilityPercent
    const secondScore = second.demoCompatibilityPercent

    if (!Number.isFinite(firstScore)) return Number.isFinite(secondScore) ? 1 : 0
    if (!Number.isFinite(secondScore)) return -1

    const scoreDifference = filters.sort === 'lowest'
      ? firstScore - secondScore
      : secondScore - firstScore

    return scoreDifference || first.name.localeCompare(second.name)
  })
}

export function getCareerMatchStats(matches, savedCareerIds) {
  return {
    careerMatches: matches.length,
    strongMatches: matches.filter(
      career => getMatchLevel(career.demoCompatibilityPercent)?.value === 'strong'
    ).length,
    savedCareers: new Set(savedCareerIds).size
  }
}
