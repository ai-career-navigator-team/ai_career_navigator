import { buildOpportunityQuery, googleTextCriteria } from '../opportunitySearchQuery.js'

export const googleAdapter = {
  id: 'google',
  method: 'keyword-search',
  endpoint: 'https://www.google.com/search',
  parameters: { q: { required: true } },
  criteria: googleTextCriteria,
  explanation: 'Opens a Google web search with compatible criteria as plain text.',
  build(criteria) {
    const { query, omitted } = buildOpportunityQuery(criteria)
    return { query, omitted, values: { q: query } }
  }
}
