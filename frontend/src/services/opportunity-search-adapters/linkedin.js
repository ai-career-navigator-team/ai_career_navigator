import { buildOpportunityQuery } from '../opportunitySearchQuery.js'

export const linkedinAdapter = {
  id: 'linkedin',
  method: 'structured-search',
  endpoint: 'https://www.linkedin.com/jobs/search/',
  parameters: { keywords: {}, location: {} },
  criteria: { query: 'text', categoryId: 'text', city: 'parameter', country: 'parameter', location: 'parameter' },
  explanation: 'LinkedIn receives keywords and, when provided, its native location field.',
  build({ query, categoryId, city, country, location }, context) {
    if (categoryId && categoryId !== 'jobs' && categoryId !== 'internships') {
      return { fallbackReason: 'LinkedIn search is available for jobs and internships.' }
    }

    const adapted = categoryId === 'internships' || context.localizedTerms
      ? buildOpportunityQuery({ query, categoryId: categoryId === 'internships' ? categoryId : '' }, context)
      : null
    const keywords = adapted?.query ?? query
    const places = [city, country].filter(Boolean)
    const nativeLocation = places.length ? [...new Set(places)].join(', ') : location
    const omitted = {}
    if (categoryId === 'jobs') omitted.categoryId = 'The destination already searches LinkedIn Jobs.'
    if (places.length && location) omitted.location = 'The explicit city or country takes precedence.'
    return { query: keywords, categoryText: adapted?.categoryText, omitted, values: { keywords, location: nativeLocation } }
  }
}
