import { EXPLORE_FILTERS } from './opportunityExploreCriteria.js'
import { parseOpportunityExploreParams } from './opportunityHubNavigation.js'

const exclusiveFilters = new Set(['workType', 'experience', 'employment', 'funding', 'duration', 'participation'])

export const googleTextCriteria = {
  query: 'text', categoryId: 'text', city: 'text', country: 'text', location: 'text',
  workType: 'text', experience: 'text', employment: 'text', funding: 'text',
  duration: 'text', language: 'text', participation: 'text'
}

function comparable(value) {
  return value.normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)?.map(token => (
    /^[a-z]{2,}[^s]s$/.test(token) ? token.slice(0, -1) : token
  )) ?? []
}

function includesPhrase(tokens, phrase) {
  return phrase.length > 0 && tokens.some((_, start) => phrase.every((token, offset) => tokens[start + offset] === token))
}

function categoryTerm(categoryId) {
  if (!categoryId) return ''
  const { category } = parseOpportunityExploreParams(new URLSearchParams({ category: categoryId }))
  return category?.terms ?? ''
}

function queryTerm(key, value) {
  if (key === 'categoryId') return categoryTerm(value)
  if (key === 'participation' && value === 'Online') return 'online'
  return value
}

export function buildOpportunityQuery(criteria) {
  const phrases = []
  const omitted = {}
  const keywords = comparable(criteria.query ?? '')

  for (const key of Object.keys(googleTextCriteria)) {
    const value = criteria[key]
    if (!value) continue
    const text = queryTerm(key, value)
    const terms = comparable(text)

    if (exclusiveFilters.has(key) && EXPLORE_FILTERS[key].options.some(option => (
      option !== value && includesPhrase(keywords, comparable(option))
    ))) {
      omitted[key] = 'The search keywords already specify a different preference.'
      continue
    }

    if (includesPhrase(comparable(phrases.join(' ')), terms)) continue
    phrases.push(text)
  }

  return { query: phrases.join(' ') || 'opportunities', omitted }
}
