import {
  buildExploreCriteriaUrl, EXPLORE_CATEGORY_DISCOVERY, EXPLORE_CATEGORY_FILTERS,
  normalizeExploreFilters, validateExploreQuery
} from './opportunityExploreCriteria.js'
import { normalizeLocalizedTerms, normalizeSearchLanguage } from './opportunitySearchLocale.js'
import { cleanNavigationSessions } from './opportunityNavigationSession.js'
import { OPPORTUNITY_PLATFORMS, parsePlatformSelections } from './opportunityPlatforms.js'

import { searchIssue } from './opportunitySearchErrors.js'

const storageVersion = 1

export const SEARCH_HISTORY_LIMIT = 50
export const SEARCH_NAME_LIMIT = 80
const legacyPlatformKey = 'opportunity-hub.platform-selections'

export function searchStorageKey(userId) {
  return `opportunity-hub.search.v1.${userId ? `user.${encodeURIComponent(userId)}` : 'anonymous'}`
}

export function emptySearchPreferences() {
  return { countries: [], cities: [], languages: [], categories: [], workTypes: [], fundingTypes: [], platforms: [] }
}

export function emptySearchData() {
  return { recording: true, history: [], saved: [], preferences: emptySearchPreferences(), platforms: null }
}

function text(value) {
  return typeof value === 'string' ? value : ''
}

function uniqueList(values, normalize) {
  return Array.isArray(values) ? [...new Set(values.map(normalize).filter(Boolean))].slice(0, 50) : []
}

export function cleanSearchName(value) {
  const name = text(value).trim().replace(/\s+/gu, ' ')
  return name.length <= SEARCH_NAME_LIMIT && !/\p{Cc}/u.test(name) ? name : ''
}

export function cleanSearchCriteria(value) {
  if (typeof value?.query !== 'string' || typeof value.categoryId !== 'string') return null
  const query = validateExploreQuery(value.query)
  if (!query.isValid) return null
  const { categoryId } = value
  const searchLanguage = normalizeSearchLanguage(value.searchLanguage)
  const localizedTerms = normalizeLocalizedTerms(value.localizedTerms)
  if (categoryId && !Object.hasOwn(EXPLORE_CATEGORY_FILTERS, categoryId)) return null
  const rawFilters = Object.fromEntries(Object.entries(value?.filters ?? {}).filter(([, item]) => typeof item === 'string'))
  return {
    query: query.value,
    ...(searchLanguage !== 'original' && { searchLanguage }),
    ...(localizedTerms && { localizedTerms }),
    categoryId,
    filters: normalizeExploreFilters(categoryId, rawFilters),
    platforms: parsePlatformSelections(JSON.stringify(value?.platforms ?? []))
  }
}

export function cleanSearchPreferences(value) {
  const filterList = (items, key) => uniqueList(items, item => normalizeExploreFilters('', { [key]: text(item) })[key])
  return {
    ...(normalizeSearchLanguage(value?.searchLanguage) !== 'original' && {
      searchLanguage: normalizeSearchLanguage(value.searchLanguage)
    }),
    countries: filterList(value?.countries, 'country'),
    cities: filterList(value?.cities, 'city'),
    languages: filterList(value?.languages, 'language'),
    categories: uniqueList(value?.categories, item => Object.hasOwn(EXPLORE_CATEGORY_DISCOVERY, text(item)) && item),
    workTypes: filterList(value?.workTypes, 'workType'),
    fundingTypes: filterList(value?.fundingTypes, 'funding'),
    platforms: parsePlatformSelections(JSON.stringify(value?.platforms ?? []))
  }
}

function cleanEntries(values, saved) {
  if (!Array.isArray(values)) return []
  const ids = new Set()
  const entries = []
  for (const item of values) {
    if (!item?.criteria || typeof item.criteria !== 'object') continue
    const criteria = cleanSearchCriteria(item.criteria)
    const id = text(item.id)
    const name = cleanSearchName(item.name)
    if (!criteria || !id || ids.has(id) || !Number.isFinite(item.timestamp) ||
        item.timestamp < 0 || item.timestamp > 8.64e15 || (saved && !name)) continue
    ids.add(id)
    entries.push({ id, timestamp: item.timestamp, criteria, ...(saved ? { name } : {}) })
  }
  return entries.sort((a, b) => b.timestamp - a.timestamp)
}

function navigationWasRecovered(raw, clean) {
  if (raw === undefined) return false
  if (!Array.isArray(raw) || raw.length !== clean.length) return true
  return raw.some((entry, index) => {
    const status = clean[index].status
    return Object.keys(entry.status).length !== Object.keys(status).length ||
      Object.entries(status).some(([id, item]) => (
        entry.status[id]?.openedAt !== item.openedAt || entry.status[id]?.reviewed !== item.reviewed
      ))
  })
}

export function readSearchData(storage, userId) {
  try {
    const raw = storage.getItem(searchStorageKey(userId))
    if (raw === null) {
      const data = emptySearchData()
      if (!userId) {
        const legacy = storage.getItem(legacyPlatformKey)
        if (legacy !== null) data.platforms = parsePlatformSelections(legacy)
      }
      return { data, available: true }
    }

    let value
    try {
      value = JSON.parse(raw)
    } catch {
      return { data: emptySearchData(), available: true, issue: searchIssue('storage-corrupted') }
    }

    if (Object.hasOwn(value ?? {}, 'version') && value.version !== storageVersion) {
      return { data: emptySearchData(), available: false, issue: searchIssue('storage-version') }
    }

    const navigation = cleanNavigationSessions(value?.navigation, OPPORTUNITY_PLATFORMS.map(platform => platform.id))
    const history = cleanEntries(value?.history, false)
    const saved = cleanEntries(value?.saved, true)
    const corrupted = !value || typeof value !== 'object' || Array.isArray(value) ||
      [ [value?.history, history], [value?.saved, saved] ].some(([raw, valid]) =>
        raw !== undefined && (!Array.isArray(raw) || raw.length !== valid.length)) ||
      navigationWasRecovered(value?.navigation, navigation)

    return {
      ...(corrupted && { issue: searchIssue('storage-corrupted') }),
      data: {
        ...(navigation.length && { navigation }),
        recording: value?.recording !== false,
        history: history.slice(0, SEARCH_HISTORY_LIMIT),
        saved,
        preferences: cleanSearchPreferences(value?.preferences),
        platforms: Array.isArray(value?.platforms) ? parsePlatformSelections(JSON.stringify(value.platforms)) : null
      },
      available: true
    }
  } catch {
    return { data: emptySearchData(), available: false, issue: searchIssue('storage-unavailable') }
  }
}

export function writeSearchData(storage, userId, data) {
  try {
    const key = searchStorageKey(userId)
    let existing
    try {
      existing = JSON.parse(storage.getItem(key))
    } catch (error) {
      if (!(error instanceof SyntaxError)) return false
    }
    if (Object.hasOwn(existing ?? {}, 'version') && existing.version !== storageVersion) return false
    storage.setItem(key, JSON.stringify({ ...data, version: storageVersion }))
    return true
  } catch {
    return false
  }
}

export function addRecentSearch(data, criteria, id, timestamp) {
  if (!data.recording || (!criteria.query && !criteria.categoryId && !Object.keys(criteria.filters).length)) return data
  const signature = item => JSON.stringify({
    ...item,
    platforms: [...item.platforms].sort()
  })
  if (data.history[0] && signature(data.history[0].criteria) === signature(criteria)) return data
  const history = [{ id, timestamp, criteria }, ...data.history].slice(0, SEARCH_HISTORY_LIMIT)
  return { ...data, history }
}

export function withSearchDefaults(params, preferences) {
  if (params.size) return params
  const url = buildExploreCriteriaUrl('', preferences.categories[0], {
    country: preferences.countries[0], city: preferences.cities[0], language: preferences.languages[0],
    workType: preferences.workTypes[0], funding: preferences.fundingTypes[0]
  })
  const defaults = new URLSearchParams(url.split('?')[1])
  if (preferences.searchLanguage) defaults.set('searchLanguage', preferences.searchLanguage)
  return defaults
}
