export const MAX_CAREER_COMPARISON_SELECTION = 3

export function getCareerComparisonProfileKey(profile = {}) {
  const email = profile.email?.trim().toLocaleLowerCase()
  const username = profile.username?.trim().toLocaleLowerCase()

  if (email) return `email:${email}`
  if (username) return `username:${username}`
  return 'guest'
}

export function getProfileScopedComparisonIds(selection, profileKey) {
  return selection?.profileKey === profileKey
    ? selection.careerIds
    : []
}

export function addCareerToComparison(selectedCareerIds, careerId, careers) {
  const availableIds = new Set(
    careers.map(career => career?.id).filter(id => typeof id === 'string')
  )
  const careerIds = [...new Set(selectedCareerIds)]
    .filter(id => availableIds.has(id))

  if (typeof careerId !== 'string' || !availableIds.has(careerId)) {
    return { careerIds, reason: 'invalid-career' }
  }

  if (careerIds.includes(careerId)) {
    return { careerIds, reason: 'already-selected' }
  }

  if (careerIds.length >= MAX_CAREER_COMPARISON_SELECTION) {
    return { careerIds, reason: 'selection-limit' }
  }

  return {
    careerIds: [...careerIds, careerId],
    reason: 'added'
  }
}

export function removeCareerFromComparison(selectedCareerIds, careerId) {
  return [...new Set(selectedCareerIds)]
    .filter(selectedCareerId => selectedCareerId !== careerId)
}

export function resolveCareerComparisonSelection(selectedCareerIds, careers) {
  const careerById = new Map(
    careers
      .filter(career => typeof career?.id === 'string')
      .map(career => [career.id, career])
  )
  const careerIds = [...new Set(selectedCareerIds)]

  if (careerIds.some(careerId => !careerById.has(careerId))) {
    return { isValid: false, reason: 'invalid-career', careerIds, careers: [] }
  }

  if (careerIds.length < 2) {
    return { isValid: false, reason: 'minimum-selection', careerIds, careers: [] }
  }

  if (careerIds.length > MAX_CAREER_COMPARISON_SELECTION) {
    return { isValid: false, reason: 'selection-limit', careerIds, careers: [] }
  }

  return {
    isValid: true,
    reason: null,
    careerIds,
    careers: careerIds.map(careerId => careerById.get(careerId))
  }
}

export function createCareerComparisonRequest(selectedCareerIds, careers) {
  const selection = resolveCareerComparisonSelection(selectedCareerIds, careers)

  return selection.isValid
    ? { careerIds: selection.careerIds }
    : null
}
