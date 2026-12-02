import { resolvePlatformRegion } from '../opportunityPlatforms.js'
import { buildOpportunityQuery } from '../opportunitySearchQuery.js'

export const indeedAdapter = {
  id: 'indeed',
  method: 'keyword-search',
  endpoint: 'https://www.indeed.com/jobs',
  parameters: { q: { required: true } },
  criteria: { query: 'text', categoryId: 'text' },
  explanation: 'Indeed receives keywords on its U.S. job search. Apply location and other filters on Indeed.',
  build({ query, categoryId }, { country, city, location, worldwide }) {
    if (categoryId && categoryId !== 'jobs' && categoryId !== 'internships') {
      return { fallbackReason: 'Indeed search is available for jobs and internships.' }
    }

    if (worldwide || ((country || city || location) && resolvePlatformRegion(country, location) !== 'US')) {
      return { fallbackReason: 'Choose a country on Indeed to search outside the verified U.S. destination.' }
    }

    const keywords = categoryId === 'internships' ? buildOpportunityQuery({ query, categoryId }).query : query
    const omitted = categoryId === 'jobs' ? { categoryId: 'The destination already searches Indeed Jobs.' } : {}
    return { query: keywords, omitted, values: { q: keywords } }
  }
}
