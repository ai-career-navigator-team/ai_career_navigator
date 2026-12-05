import { resolvePlatformRegion } from '../opportunityPlatforms.js'
import { buildOpportunityQuery } from '../opportunitySearchQuery.js'

export const indeedAdapter = {
  id: 'indeed',
  method: 'keyword-search',
  endpoint: 'https://www.indeed.com/jobs',
  parameters: { q: { required: true } },
  criteria: { query: 'text', categoryId: 'text' },
  explanation: 'Indeed receives keywords on its U.S. job search. Apply location and other filters on Indeed.',
  build({ query, categoryId }, context) {
    const { country, city, location, worldwide } = context
    if (categoryId && categoryId !== 'jobs' && categoryId !== 'internships') {
      return { fallbackReason: 'Indeed search is available for jobs and internships.' }
    }

    if (worldwide || ((country || city || location) && resolvePlatformRegion(country, location, city) !== 'US')) {
      return { fallbackCode: 'unsupported-region', fallbackReason: 'Choose a country on Indeed to search outside the verified U.S. destination.' }
    }

    const adapted = categoryId === 'internships' || context.localizedTerms
      ? buildOpportunityQuery({ query, categoryId: categoryId === 'internships' ? categoryId : '' }, context)
      : null
    const keywords = adapted?.query ?? query
    const omitted = categoryId === 'jobs' ? { categoryId: 'The destination already searches Indeed Jobs.' } : {}
    return { query: keywords, categoryText: adapted?.categoryText, omitted, values: { q: keywords } }
  }
}
