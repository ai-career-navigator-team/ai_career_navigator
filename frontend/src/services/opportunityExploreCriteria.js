import {
  buildOpportunityExploreUrl, parseOpportunityExploreParams, validateOpportunityQuery
} from './opportunityHubNavigation.js'

export const EXPLORE_FILTERS = {
  workType: { label: 'Work Type', options: ['On-site', 'Hybrid', 'Remote'] },
  experience: { label: 'Experience Level', options: ['Entry level', 'Mid level', 'Senior level'] },
  employment: { label: 'Employment Type', options: ['Full-time', 'Part-time', 'Contract', 'Temporary', 'Freelance'] },
  funding: { label: 'Funding Type', options: ['Fully funded', 'Partially funded', 'Self-funded'] },
  duration: { label: 'Duration', options: ['Under 1 month', '1–3 months', '4–6 months', '7–12 months', 'Over 12 months'] },
  language: { label: 'Language' },
  datePosted: { label: 'Date Posted', options: ['Past 24 hours', 'Past week', 'Past month'] },
  participation: { label: 'Participation Format', options: ['In person', 'Online', 'Hybrid'] }
}

const studyFilters = ['funding', 'duration', 'language']
const shortEventFilters = ['language', 'participation', 'datePosted']

export const EXPLORE_CATEGORY_FILTERS = {
  jobs: ['experience', 'employment', 'workType', 'datePosted'],
  internships: ['experience', 'duration', 'workType', 'datePosted'],
  scholarships: studyFilters,
  'academic-programs': studyFilters,
  'summer-schools': studyFilters,
  'winter-schools': studyFilters,
  volunteering: ['duration', 'language', 'participation'],
  'events-conferences': shortEventFilters,
  competitions: shortEventFilters,
  research: ['funding', 'duration', 'language', 'workType', 'datePosted'],
  'exchange-programs': studyFilters,
  hackathons: shortEventFilters,
  'summer-winter-schools': studyFilters,
  'competitions-hackathons': shortEventFilters
}

export const EXPLORE_TEXT_LIMIT = 100

function normalizeText(value) {
  return value.normalize('NFC').trim().replace(/\s+/gu, ' ')
}

function filterText(value = '') {
  const normalized = normalizeText(value)
  return normalized.length <= EXPLORE_TEXT_LIMIT && !/\p{Cc}/u.test(normalized)
    ? normalized
    : ''
}

export function validateExploreQuery(value) {
  const query = normalizeText(value)
  if (/\p{Cc}/u.test(query)) {
    return { value: query, isValid: false, error: 'Remove unsupported characters from your search.' }
  }
  return query ? validateOpportunityQuery(query) : { value: '', isValid: true, error: null }
}

export function getExploreFilterKeys(categoryId) {
  return Object.hasOwn(EXPLORE_CATEGORY_FILTERS, categoryId)
    ? EXPLORE_CATEGORY_FILTERS[categoryId]
    : Object.keys(EXPLORE_FILTERS)
}

export function normalizeExploreFilters(categoryId, filters) {
  const normalized = {}
  if (filters.worldwide === 'true') {
    normalized.worldwide = 'true'
  } else {
    for (const key of ['country', 'city', 'location']) {
      const value = filterText(filters[key])
      if (value) normalized[key] = value
    }
  }
  for (const key of getExploreFilterKeys(categoryId)) {
    const rawValue = filters[key]
    const options = EXPLORE_FILTERS[key].options
    const value = options ? options.find(option => option === rawValue) : filterText(rawValue)
    if (value) normalized[key] = value
  }
  return normalized
}

export function parseExploreCriteria(params) {
  const normalizedParams = new URLSearchParams(params)
  if (params.getAll('q').length === 1) normalizedParams.set('q', normalizeText(params.get('q')))
  const { category, query, error } = parseOpportunityExploreParams(normalizedParams)
  const validation = validateExploreQuery(query)
  const entries = [...new Set(params.keys())]
    .filter(key => params.getAll(key).length === 1)
    .map(key => [key, params.get(key)])

  return {
    categoryId: category?.id ?? '',
    categoryTerms: category?.terms,
    query: validation.isValid ? validation.value : query,
    filters: normalizeExploreFilters(category?.id, Object.fromEntries(entries)),
    error: error || validation.error
  }
}

export function buildExploreCriteriaUrl(query, categoryId, filters) {
  const base = buildOpportunityExploreUrl({ query: query || undefined, category: categoryId || undefined })
  const [path, search] = base.split('?')
  const params = new URLSearchParams(search)
  for (const [key, value] of Object.entries(normalizeExploreFilters(categoryId, filters))) {
    params.set(key, value)
  }
  return params.size ? `${path}?${params}` : path
}
