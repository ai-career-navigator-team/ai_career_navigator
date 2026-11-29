export function buildOpportunitySearchUrl(searchTerms, query = '') {
  const terms = [searchTerms, query]
    .map(value => value.trim())
    .filter(Boolean)
    .join(' ')

  return `https://www.google.com/search?q=${encodeURIComponent(terms)}`
}
