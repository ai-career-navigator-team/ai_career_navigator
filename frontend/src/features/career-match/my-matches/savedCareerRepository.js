const STORAGE_PREFIX = 'ai-career-match:saved-careers:v1:'

function getProfileScope(profile = {}) {
  const email = profile.email?.trim().toLocaleLowerCase()
  const username = profile.username?.trim().toLocaleLowerCase()

  if (email) return `email:${email}`
  if (username) return `username:${username}`
  return 'guest'
}

export function getSavedCareerStorageKey(profile) {
  return `${STORAGE_PREFIX}${encodeURIComponent(getProfileScope(profile))}`
}

function getStorage() {
  if (!globalThis.localStorage) {
    throw new Error('Saved Careers storage is unavailable in this browser.')
  }

  return globalThis.localStorage
}

function readCareerIds(profile) {
  const stored = getStorage().getItem(getSavedCareerStorageKey(profile))
  if (stored === null) return []

  let careerIds
  try {
    careerIds = JSON.parse(stored)
  } catch (error) {
    throw new Error('Saved Careers data is invalid and could not be loaded.', {
      cause: error
    })
  }

  if (
    !Array.isArray(careerIds) ||
    careerIds.some(careerId => typeof careerId !== 'string')
  ) {
    throw new Error('Saved Careers data has an invalid format.')
  }

  return [...new Set(careerIds)]
}

function writeCareerIds(profile, careerIds) {
  const uniqueCareerIds = [...new Set(careerIds)]
  getStorage().setItem(
    getSavedCareerStorageKey(profile),
    JSON.stringify(uniqueCareerIds)
  )
  return uniqueCareerIds
}

export const savedCareerRepository = {
  list: readCareerIds,

  save(profile, careerId) {
    const careerIds = readCareerIds(profile)
    if (careerIds.includes(careerId)) return careerIds
    return writeCareerIds(profile, [...careerIds, careerId])
  },

  remove(profile, careerId) {
    return writeCareerIds(
      profile,
      readCareerIds(profile).filter(savedCareerId => savedCareerId !== careerId)
    )
  }
}
