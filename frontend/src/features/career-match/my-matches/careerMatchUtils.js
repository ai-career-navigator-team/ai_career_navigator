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
    level => score >= level.minimum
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

    const firstValid = getMatchLevel(firstScore) !== null
    const secondValid = getMatchLevel(secondScore) !== null

    if (!firstValid && !secondValid) {
      return first.name.localeCompare(second.name)
    }
    if (!firstValid) return 1
    if (!secondValid) return -1

    const scoreDifference = filters.sort === 'lowest'
      ? firstScore - secondScore
      : secondScore - firstScore

    return scoreDifference || first.name.localeCompare(second.name)
  })
}

export function getCareerMatchStats(matches, savedCareerIds) {
  const ratedMatches = matches.filter(career =>
    getMatchLevel(career.demoCompatibilityPercent) !== null
  )
  const bestCareer = ratedMatches.reduce((best, career) => (
    !best ||
    career.demoCompatibilityPercent > best.demoCompatibilityPercent
      ? career
      : best
  ), null)

  return {
    totalMatches: matches.length,
    strongMatches: matches.filter(
      career => getMatchLevel(career.demoCompatibilityPercent)?.value === 'strong'
    ).length,
    bestMatch: bestCareer
      ? {
          id: bestCareer.id,
          name: bestCareer.name,
          compatibilityPercent: bestCareer.demoCompatibilityPercent
        }
      : null,
    averageCompatibility: ratedMatches.length
      ? Math.round(
          ratedMatches.reduce(
            (total, career) => total + career.demoCompatibilityPercent,
            0
          ) / ratedMatches.length
        )
      : null,
    ratedMatches: ratedMatches.length,
    savedCareers: new Set(savedCareerIds).size
  }
}

export function getProfileReadiness(dataStatus) {
  if (!dataStatus) return []

  const items = []

  if (typeof dataStatus.profileComplete === 'boolean') {
    items.push({
      key: 'personal-profile',
      title: 'Personal Profile',
      status: dataStatus.profileComplete ? 'complete' : 'incomplete',
      statusLabel: dataStatus.profileComplete ? 'Complete' : 'Incomplete',
      description: dataStatus.profileComplete
        ? 'Current status and career goal are on file.'
        : 'Add your current status and career goal to complete your profile.'
    })
  }

  if (typeof dataStatus.careerTestCompleted === 'boolean') {
    const status = dataStatus.careerTestCompleted
      ? 'complete'
      : dataStatus.source === 'demonstration'
        ? 'unavailable'
        : 'incomplete'

    items.push({
      key: 'career-test',
      title: 'Career Test Results',
      status,
      statusLabel: {
        complete: 'Complete',
        incomplete: 'Incomplete',
        unavailable: 'Unavailable'
      }[status],
      description: {
        complete: 'Career Test results are available.',
        incomplete: 'Complete the Career Test to add assessment results.',
        unavailable: 'The Career Test integration is unavailable in demo mode.'
      }[status]
    })
  }

  if (typeof dataStatus.skillsAvailable === 'boolean') {
    const status = dataStatus.skillsAvailable ? 'available' : 'unavailable'

    items.push({
      key: 'skills-profile',
      title: 'Skills Profile',
      status,
      statusLabel: status === 'available' ? 'Available' : 'Unavailable',
      description: dataStatus.skillsAvailable
        ? 'Skills profile data is available to Career Match.'
        : dataStatus.source === 'demonstration'
          ? 'The skills integration is unavailable in demo mode.'
          : 'Skills profile data is not available.'
    })
  }

  return items
}


const MATCH_DIMENSIONS = [
  { key: 'skills', label: 'Skills Match' },
  { key: 'personality', label: 'Personality Match' },
  { key: 'interests', label: 'Interests Match' },
  { key: 'careerGoals', label: 'Career Goals Match' }
]

export function getMatchScoreBreakdown(career, source) {
  return MATCH_DIMENSIONS.map(dimension => {
    const score = source === 'connected'
      ? career?.matchBreakdown?.[dimension.key]
      : null

    return {
      ...dimension,
      score: getMatchLevel(score) ? score : null
    }
  })
}
