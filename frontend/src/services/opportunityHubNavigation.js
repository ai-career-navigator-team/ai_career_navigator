export const MAX_OPPORTUNITY_QUERY_LENGTH = 200

export const OPPORTUNITY_CATEGORIES = Object.freeze([
  { id: 'jobs', name: 'Jobs', terms: 'jobs' },
  { id: 'internships', name: 'Internships', terms: 'internships' },
  { id: 'scholarships', name: 'Scholarships', terms: 'scholarships' },
  { id: 'academic-programs', name: 'Academic programs', terms: 'academic programs' },
  { id: 'summer-winter-schools', name: 'Summer & winter schools', terms: 'summer schools and winter schools' },
  { id: 'events-conferences', name: 'Events & conferences', terms: 'events and conferences' },
  { id: 'volunteering', name: 'Volunteering', terms: 'volunteer opportunities' },
  { id: 'competitions-hackathons', name: 'Competitions & hackathons', terms: 'competitions and hackathons' },
  { id: 'exchange-programs', name: 'Exchange programs', terms: 'student exchange programs' },
  { id: 'research', name: 'Research', terms: 'research fellowships' }
].map(Object.freeze))

export const MY_OPPORTUNITY_SECTIONS = Object.freeze([
  {
    id: 'saved',
    name: 'Saved',
    description: 'Opportunities you save will be collected here.',
    emptyMessage: 'No saved opportunities yet.'
  },
  {
    id: 'applied',
    name: 'Applied',
    description: 'Applications you track will appear here.',
    emptyMessage: 'No applications tracked yet.'
  },
  {
    id: 'interviews',
    name: 'Interviews',
    description: 'Interview details you track will appear here.',
    emptyMessage: 'No interviews tracked yet.'
  },
  {
    id: 'contacts',
    name: 'Contacts',
    description: 'People and contacts you save will appear here.',
    emptyMessage: 'No contacts saved yet.'
  },
  { id: 'organizations', name: 'Organizations' },
  { id: 'messages', name: 'Messages' },
  { id: 'analyses', name: 'Analyses' }
].map(Object.freeze))

const exploreCategoriesById = new Map([
  ...OPPORTUNITY_CATEGORIES,
  { id: 'summer-schools', name: 'Summer Schools', terms: 'summer schools' },
  { id: 'winter-schools', name: 'Winter Schools', terms: 'winter schools' },
  { id: 'competitions', name: 'Competitions', terms: 'competitions' },
  { id: 'hackathons', name: 'Hackathons', terms: 'hackathons' }
].map(category => [category.id, Object.freeze(category)]))
const sectionsById = new Map(MY_OPPORTUNITY_SECTIONS.map(section => [section.id, section]))

export function validateOpportunityQuery(value) {
  const query = typeof value === 'string' ? value.trim() : ''

  if (!query) {
    return { isValid: false, value: query, error: 'Enter a search term before continuing.' }
  }

  if (query.length > MAX_OPPORTUNITY_QUERY_LENGTH) {
    return {
      isValid: false,
      value: query,
      error: `Search terms must be ${MAX_OPPORTUNITY_QUERY_LENGTH} characters or fewer.`
    }
  }

  return { isValid: true, value: query, error: null }
}

export function buildOpportunityExploreUrl({ query, category } = {}) {
  const params = new URLSearchParams()

  if (query !== undefined && query !== null) {
    const validation = validateOpportunityQuery(query)
    if (!validation.isValid) throw new TypeError(validation.error)
    params.set('q', validation.value)
  }

  if (category !== undefined && category !== null) {
    if (!exploreCategoriesById.has(category)) throw new TypeError('Choose a valid opportunity category.')
    params.set('category', category)
  }

  const search = params.toString()
  return `/job-finder/explore${search ? `?${search}` : ''}`
}

export function parseOpportunityExploreParams(params) {
  const queries = params.getAll('q')
  const categories = params.getAll('category')

  if (queries.length > 1 || categories.length > 1) {
    return { query: '', category: null, error: 'The search URL contains duplicate parameters.' }
  }

  const queryParam = queries[0]
  const categoryParam = categories[0]
  const validation = queryParam === undefined
    ? { isValid: true, value: '', error: null }
    : validateOpportunityQuery(queryParam)

  if (!validation.isValid) {
    return { query: validation.value, category: null, error: validation.error }
  }

  if (categoryParam !== undefined && !exploreCategoriesById.has(categoryParam)) {
    return { query: validation.value, category: null, error: 'Choose a valid opportunity category.' }
  }

  const category = categoryParam === undefined
    ? null
    : exploreCategoriesById.get(categoryParam)

  return { query: validation.value, category, error: null }
}

export function buildMyOpportunitiesUrl(sectionId) {
  if (!sectionsById.has(sectionId)) throw new TypeError('Choose a valid My Opportunities section.')

  const params = new URLSearchParams({ section: sectionId })
  return `/job-finder/my-opportunities?${params}`
}

export function parseMyOpportunitySection(params) {
  const sections = params.getAll('section')

  if (sections.length > 1) {
    return { section: null, error: 'Choose one My Opportunities section.' }
  }

  if (sections.length === 0) {
    return { section: MY_OPPORTUNITY_SECTIONS[0], error: null }
  }

  const section = sectionsById.get(sections[0])
  return section
    ? { section, error: null }
    : { section: null, error: 'Choose a valid My Opportunities section.' }
}
