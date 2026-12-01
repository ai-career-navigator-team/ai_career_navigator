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

export function updateExploreFilter(filters, key, value) {
  const next = { ...filters, [key]: value }
  if (key === 'country' || key === 'city' || (key === 'worldwide' && value)) delete next.location
  if (key === 'worldwide' && value) {
    delete next.country
    delete next.city
  }
  return next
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

export const EXPLORE_CATEGORY_DISCOVERY = {
  jobs: {
    name: 'Jobs',
    description: 'Explore roles by job title, skill, or industry.',
    keywords: ['software engineer', 'project coordinator', 'customer success'],
    preferences: [['employment', 'Full-time'], ['workType', 'Remote']],
    empty: 'Try a specific job title and add an industry or skill to narrow your search.'
  },
  internships: {
    name: 'Internships',
    description: 'Find hands-on placements for students and early-career applicants.',
    keywords: ['marketing internship', 'data analyst internship', 'engineering placement'],
    preferences: [['duration', '1–3 months'], ['experience', 'Entry level']],
    empty: 'Try a field of study or role, then narrow by placement length.'
  },
  scholarships: {
    name: 'Scholarships',
    description: 'Explore awards that help cover tuition and study costs.',
    keywords: ['merit scholarship', 'graduate scholarship', 'tuition award'],
    preferences: [['funding', 'Fully funded'], ['funding', 'Partially funded']],
    empty: 'Try adding your degree level or field of study to your scholarship search.'
  },
  'academic-programs': {
    name: 'Academic Programs',
    description: 'Explore degrees, certificates, and other structured courses of study.',
    keywords: ['public health masters', 'data science certificate', 'engineering degree'],
    preferences: [['duration', 'Over 12 months'], ['funding', 'Fully funded']],
    empty: 'Try a subject together with the qualification you want to earn.'
  },
  'summer-schools': {
    name: 'Summer Schools',
    description: 'Find short courses and intensive study programs held during summer.',
    keywords: ['language immersion', 'summer research school', 'summer design course'],
    preferences: [['duration', 'Under 1 month'], ['funding', 'Partially funded']],
    empty: 'Try combining a subject with your preferred summer destination.'
  },
  'winter-schools': {
    name: 'Winter Schools',
    description: 'Explore intensive courses and workshops held during winter.',
    keywords: ['winter language course', 'winter research school', 'winter design workshop'],
    preferences: [['duration', 'Under 1 month'], ['funding', 'Fully funded']],
    empty: 'Try a winter session with a subject or destination you want to explore.'
  },
  volunteering: {
    name: 'Volunteering',
    description: 'Find ways to contribute your time and skills to causes you care about.',
    keywords: ['literacy tutoring', 'conservation volunteer', 'community outreach'],
    preferences: [['participation', 'In person'], ['participation', 'Online']],
    empty: 'Try a cause you care about and choose how you would like to participate.'
  },
  'events-conferences': {
    name: 'Events and Conferences',
    description: 'Explore conferences, workshops, and professional gatherings.',
    keywords: ['climate conference', 'product design workshop', 'career fair'],
    preferences: [['participation', 'Online'], ['participation', 'In person']],
    empty: 'Try a topic or industry and choose a participation format.'
  },
  competitions: {
    name: 'Competitions',
    description: 'Explore contests and challenges where you can put your skills to work.',
    keywords: ['business case competition', 'essay contest', 'design challenge'],
    preferences: [['participation', 'Online'], ['datePosted', 'Past month']],
    empty: 'Try searching by discipline or contest type.'
  },
  research: {
    name: 'Research and Fellowships',
    description: 'Explore research placements, fellowships, and funded projects.',
    keywords: ['visiting research fellowship', 'public health research', 'doctoral fellowship'],
    preferences: [['funding', 'Fully funded'], ['duration', '7–12 months']],
    empty: 'Try a research topic and the type of fellowship or placement you want.'
  },
  'exchange-programs': {
    name: 'Exchange Programs',
    description: 'Explore study exchanges and cross-cultural academic experiences.',
    keywords: ['semester exchange', 'university exchange', 'cultural exchange'],
    preferences: [['duration', '4–6 months'], ['funding', 'Partially funded']],
    empty: 'Try a destination, host institution, or exchange duration.'
  },
  hackathons: {
    name: 'Hackathons',
    description: 'Find events where teams build and present projects in a short time.',
    keywords: ['civic tech hackathon', 'university hackathon', 'open source hackathon'],
    preferences: [['participation', 'Online'], ['participation', 'Hybrid']],
    empty: 'Try a project theme or technology and choose how you want to participate.'
  }
}
