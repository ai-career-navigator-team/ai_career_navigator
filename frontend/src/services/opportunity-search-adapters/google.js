import { buildOpportunityQuery, googleTextCriteria } from '../opportunitySearchQuery.js'

export const googleAdapter = {
  id: 'google',
  method: 'keyword-search',
  endpoint: 'https://www.google.com/search',
  parameters: { q: { required: true } },
  criteria: googleTextCriteria,
  explanation: 'Opens a Google web search with compatible criteria as plain text.',
  build(criteria, context) {
    const { query, omitted, categoryText } = buildOpportunityQuery(criteria, context)
    return { query, omitted, categoryText, values: { q: query } }
  }
}
