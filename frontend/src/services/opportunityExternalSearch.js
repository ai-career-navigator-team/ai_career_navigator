import { EXPLORE_FILTERS } from './opportunityExploreCriteria.js'
import { findOpportunityPlatforms, OPPORTUNITY_PLATFORMS, PLATFORM_REGIONS, resolvePlatformRegion } from './opportunityPlatforms.js'
import { buildExternalSearchUrl, hasValidSearchParameters } from './opportunitySearchLinks.js'
import { googleAdapter } from './opportunity-search-adapters/google.js'
import { indeedAdapter } from './opportunity-search-adapters/indeed.js'
import { linkedinAdapter } from './opportunity-search-adapters/linkedin.js'
import { SEARCH_LANGUAGES } from './opportunitySearchLocale.js'
import { searchIssue } from './opportunitySearchErrors.js'
import { cleanSearchCriteria } from './opportunitySearchStorage.js'

const registry = new Map(OPPORTUNITY_PLATFORMS.map(platform => [platform.id, platform]))
const locationLabels = { country: 'Country', city: 'City', worldwide: 'Worldwide', location: 'Location' }

// Official website fallbacks come from the platform registry.
const adapters = new Map([googleAdapter, linkedinAdapter, indeedAdapter].map(adapter => [adapter.id, adapter]))

export function searchCriterionLabel(key) {
  return locationLabels[key] ?? EXPLORE_FILTERS[key]?.label ?? (key === 'query' ? 'Keywords' : 'Category')
}

export function validateSearchRequest(input, preferences) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { request: null, error: searchIssue('invalid-criteria').message }
  }

  const candidate = {
    query: input.query ?? '',
    categoryId: input.categoryId ?? '',
    filters: input.filters ?? {},
    searchLanguage: input.searchLanguage ?? preferences?.searchLanguage,
    localizedTerms: input.localizedTerms,
    platforms: input.platforms ?? preferences?.platforms ?? []
  }
  if (typeof candidate.filters !== 'object' || Array.isArray(candidate.filters) || !Array.isArray(candidate.platforms)) {
    return { request: null, error: searchIssue('invalid-criteria').message }
  }

  const request = cleanSearchCriteria(candidate)
  return request
    ? { request, error: null }
    : { request: null, error: searchIssue('invalid-criteria').message }
}

export function getPlatformCapabilities(platformId) {
  if (!registry.has(platformId)) return null
  const adapter = adapters.get(platformId)
  const structured = Object.keys(adapter?.criteria ?? {}).filter(key => adapter.criteria[key] === 'parameter')
  return {
    keywords: Boolean(adapter?.criteria.query),
    locationParameters: ['country', 'city', 'worldwide', 'location'].filter(key => structured.includes(key)),
    categoryParameter: structured.includes('categoryId'),
    languageParameter: structured.includes('language'),
    additionalFilters: structured.filter(key => Object.hasOwn(EXPLORE_FILTERS, key) && key !== 'language'),
    directSearchUrl: Boolean(adapter),
    websiteOnly: !adapter
  }
}

export function validatePlatformDestination(platformId, method, href) {
  const platform = registry.get(platformId)
  const adapter = adapters.get(platformId)
  const expected = method === 'website' ? platform?.website : adapter && method === adapter.method ? adapter.endpoint : undefined
  if (!expected || typeof href !== 'string' || !href.startsWith('https://') || href.includes('#') || /[\p{Cc}\s\\]/u.test(href)) return null

  try {
    decodeURIComponent(href)
    const url = new URL(href)
    const approved = new URL(expected)
    if (url.protocol !== 'https:' || url.username || url.password || url.hash ||
        url.origin !== approved.origin || url.pathname !== approved.pathname) return null

    if (method === 'website') return href === approved.href ? url.href : null
    if (!href.startsWith(`${approved.origin}${approved.pathname}?`)) return null

    return url.searchParams.size && hasValidSearchParameters(url.searchParams, adapter.parameters) ? url.href : null
  } catch {
    return null
  }
}

export function getPlatformRecommendationContext(request, preferred = []) {
  const { country, city, location, worldwide } = request.filters
  const market = worldwide ? '' : resolvePlatformRegion(country, location, city)
  return {
    location: market,
    language: request.searchLanguage ?? 'original',
    preferred,
    verified: [...adapters.keys()].filter(id => id !== 'indeed' || market === 'US' ||
      (!worldwide && !country && !city && !location))
  }
}

export function recommendSearchPlatforms(request, preferred = request.platforms) {
  return findOpportunityPlatforms({
    category: request.categoryId,
    ...getPlatformRecommendationContext(request, preferred),
    recommended: true
  }).map(platform => platform.id)
}

export function resolveAdapterAttempt(adapter, supported, context, validateDestination) {
  let result
  try {
    result = adapter.build(supported, context)
  } catch {
    return { issue: searchIssue('adapter-failed') }
  }

  if (result?.fallbackReason) return { ...result, issue: searchIssue(result.fallbackCode ?? 'unsupported-parameters') }
  if (!result?.values) return { issue: searchIssue('adapter-failed') }
  if (!Object.values(result.values).some(Boolean)) return { issue: searchIssue('missing-criteria') }

  try {
    const href = buildExternalSearchUrl(adapter.endpoint, adapter.parameters, result.values)
    const destination = validateDestination(adapter.id, adapter.method, href)
    return destination ? { ...result, destination } : { issue: searchIssue('invalid-destination') }
  } catch {
    return { issue: searchIssue('invalid-destination') }
  }
}

function buildSearchDestination(adapter, active, request) {
  if (!adapter) return null
  const supported = Object.fromEntries(Object.entries(active).filter(([key]) => Object.hasOwn(adapter.criteria, key)))
  const context = { country: active.country, city: active.city, location: active.location, worldwide: active.worldwide,
    searchLanguage: request.searchLanguage, localizedTerms: request.localizedTerms }
  return resolveAdapterAttempt(adapter, supported, context, validatePlatformDestination)
}

export function planPlatformSearch(request, platformId) {
  const platform = registry.get(platformId)
  if (!platform) return null

  const adapter = adapters.get(platformId)
  const website = validatePlatformDestination(platformId, 'website', platform.website)
  const fallback = website ? { method: 'website', destination: website } : null
  const active = { query: request.query, categoryId: request.categoryId, ...request.filters }
  const result = buildSearchDestination(adapter, active, request)
  const candidate = result?.destination ? result : null
  const method = candidate ? adapter.method : fallback?.method ?? 'unavailable'
  const compatible = { parameters: {}, text: {} }
  const unsupported = []

  for (const [key, value] of Object.entries(active)) {
    if (!value) continue
    const reason = candidate?.omitted?.[key]
    const support = candidate && !reason && Object.hasOwn(adapter.criteria, key) && adapter.criteria[key]
    if (support === 'parameter') compatible.parameters[key] = value
    else if (support === 'text') compatible.text[key] = value
    else unsupported.push({
      key, value, reason,
      label: searchCriterionLabel(key)
    })
  }

  const explanation = candidate ? adapter.explanation
    : method === 'website' ? 'Opens the official website. Apply criteria on the provider’s site.'
      : 'This platform has no approved destination.'

  const { country, city, location, worldwide } = request.filters
  const market = country || worldwide ? '' : resolvePlatformRegion('', location, city)
  const inferredCountry = PLATFORM_REGIONS[market]

  return {
    platformId, method, destination: candidate?.destination ?? fallback?.destination ?? null,
    query: candidate?.query ?? null,
    originalKeywords: request.query,
    targetCountry: worldwide ? 'Worldwide' : country || (inferredCountry ? `${inferredCountry} (inferred)` : 'Any country'),
    targetCity: city || location || '',
    searchLanguage: SEARCH_LANGUAGES[request.searchLanguage ?? 'original'],
    categoryTerms: candidate?.categoryText ?? '',
    termSource: request.localizedTerms ? 'Manually edited' : request.searchLanguage ? 'Local dictionary' : 'Default category terms',
    issue: method === 'unavailable' ? searchIssue('invalid-destination') : result?.issue ??
      (unsupported.length ? searchIssue('unsupported-parameters') : null),
    fallback, fallbackReason: result?.fallbackReason ?? null, compatible, unsupported,
    explanations: [explanation, ...(result?.fallbackReason ? [result.fallbackReason] : []), ...(unsupported.length
      ? [`Criteria kept in Explore: ${unsupported.map(item => item.label).join(', ')}.`] : [])]
  }
}

export function safePlanPlatformSearch(request, platformId) {
  try {
    return planPlatformSearch(request, platformId)
  } catch {
    const platform = registry.get(platformId)
    const destination = validatePlatformDestination(platformId, 'website', platform?.website)
    return {
      platformId, method: destination ? 'website' : 'unavailable', destination,
      fallback: destination ? { method: 'website', destination } : null,
      issue: searchIssue('adapter-failed'),
      compatible: { text: {}, parameters: {} },
      unsupported: Object.entries({ query: request.query, categoryId: request.categoryId, ...request.filters })
        .filter(([, value]) => Boolean(value))
        .map(([key, value]) => ({ key, value, label: searchCriterionLabel(key) })),
      originalKeywords: request.query,
      targetCountry: request.filters.worldwide ? 'Worldwide' : request.filters.country || 'Any country',
      targetCity: request.filters.city || request.filters.location || '',
      searchLanguage: SEARCH_LANGUAGES[request.searchLanguage ?? 'original'],
      explanations: ['Use the approved website or retry search preparation.']
    }
  }
}

function buildExternalSearchPlan(input, preferences) {
  const { request, error } = validateSearchRequest(input, preferences)
  if (error) return { error, plan: null }

  return {
    error: null,
    plan: {
      request,
      selectedPlatforms: request.platforms,
      recommendedPlatforms: recommendSearchPlatforms(request, [...new Set([...request.platforms, ...(preferences?.platforms ?? [])])]),
      executions: request.platforms.map(platformId => safePlanPlatformSearch(request, platformId))
    }
  }
}

export function createExternalSearchPlan(input, preferences) {
  try {
    return buildExternalSearchPlan(input, preferences)
  } catch {
    const issue = searchIssue('unexpected')
    return { issue, error: issue.message, plan: null }
  }
}

export function mergePlatformSelections(selected, additions) {
  return [...new Set([...selected, ...additions])].filter(id => registry.has(id))
}

export function searchPlanSignature(request) {
  return JSON.stringify([
    request.query, request.categoryId, request.searchLanguage ?? 'original', request.localizedTerms ?? '',
    Object.entries(request.filters).sort(([first], [second]) => first.localeCompare(second)),
    [...request.platforms].sort()
  ])
}

export function countSearchExecutions(executions) {
  const counts = { dynamic: 0, website: 0, unavailable: 0 }
  for (const { method } of executions) {
    if (method === 'website') counts.website += 1
    else if (method === 'unavailable') counts.unavailable += 1
    else counts.dynamic += 1
  }
  return counts
}

export function formatSearchPlanLinks(plan) {
  return plan.executions.flatMap(({ platformId, method, destination }) => {
    const url = validatePlatformDestination(platformId, method, destination)
    const platform = registry.get(platformId)
    if (!url || !platform) return []
    const label = method === 'website' ? 'Official website' : 'Search'
    return [`${platform.name} — ${label}\n${url}`]
  }).join('\n\n')
}
