import { localizeSearchFilter, localizedCategoryTerms, localizedGenericTerms } from './opportunitySearchLocale.js'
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
  if (phrase.length === 1 && /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+$/u.test(phrase[0])) {
    return tokens.some(token => token.includes(phrase[0]))
  }
  return phrase.length > 0 && tokens.some((_, start) => phrase.every((token, offset) => tokens[start + offset] === token))
}

function categoryTerm(categoryId) {
  if (!categoryId) return ''
  const { category } = parseOpportunityExploreParams(new URLSearchParams({ category: categoryId }))
  return category?.terms ?? ''
}

function queryTerm(key, value, options) {
  if (key === 'categoryId') return options.localizedTerms || localizedCategoryTerms(options.searchLanguage, value) || categoryTerm(value)
  const localized = localizeSearchFilter(options.searchLanguage, key, value)
  if (localized === value && key === 'participation' && value === 'Online') return 'online'
  return localized
}

export function buildOpportunityQuery(criteria, options = {}) {
  const phrases = []
  const omitted = {}
  let categoryText = ''
  const keywords = comparable(criteria.query ?? '')

  for (const key of Object.keys(googleTextCriteria)) {
    const value = criteria[key]
    if (!value) continue
    const text = queryTerm(key, value, options)
    if (key === 'categoryId') categoryText = text
    const terms = comparable(text)

    if (exclusiveFilters.has(key) && EXPLORE_FILTERS[key].options.some(option => (
      option !== value && (includesPhrase(keywords, comparable(option)) || includesPhrase(keywords, comparable(localizeSearchFilter(options.searchLanguage, key, option))))
    ))) {
      omitted[key] = 'The search keywords already specify a different preference.'
      continue
    }

    if (includesPhrase(comparable(phrases.join(' ')), terms)) continue
    phrases.push(text)
  }

  if (!criteria.categoryId && options.localizedTerms) {
    categoryText = options.localizedTerms
    if (!includesPhrase(comparable(phrases.join(' ')), comparable(categoryText))) phrases.push(categoryText)
  }
  return { query: phrases.join(' ') || localizedGenericTerms(options.searchLanguage), omitted, categoryText }
}
