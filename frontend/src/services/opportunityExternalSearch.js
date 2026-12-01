import { EXPLORE_FILTERS } from './opportunityExploreCriteria.js'
import { parseOpportunityExploreParams } from './opportunityHubNavigation.js'
import { findOpportunityPlatforms, OPPORTUNITY_PLATFORMS, resolvePlatformRegion } from './opportunityPlatforms.js'
import { buildOpportunitySearchUrl } from './opportunitySearchLinks.js'
import { cleanSearchCriteria } from './opportunitySearchStorage.js'

const registry = new Map(OPPORTUNITY_PLATFORMS.map(platform => [platform.id, platform]))
const locationLabels = { country: 'Country', city: 'City', worldwide: 'Worldwide', location: 'Location' }

// An adapter declares the exact endpoint, URL parameter names, and how each criterion is carried.
const adapters = new Map([
  ['google', {
    method: 'keyword-search',
    endpoint: 'https://www.google.com/search',
    parameters: ['q'],
    criteria: { query: 'text', categoryId: 'text' },
    build(candidate) {
      const { category } = parseOpportunityExploreParams(new URLSearchParams(
        candidate.categoryId ? { category: candidate.categoryId } : {}
      ))
      const terms = category?.id === 'research'
        ? 'research opportunities and fellowships'
        : category?.terms ?? 'opportunities'
      return buildOpportunitySearchUrl(terms, candidate.query)
    }
  }]
])

export function validateSearchRequest(input, preferences) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { request: null, error: 'Provide Explore search criteria.' }
  }

  const candidate = {
    query: input.query ?? '',
    categoryId: input.categoryId ?? '',
    filters: input.filters ?? {},
    platforms: input.platforms ?? preferences?.platforms ?? []
  }
  if (typeof candidate.filters !== 'object' || Array.isArray(candidate.filters) || !Array.isArray(candidate.platforms)) {
    return { request: null, error: 'Use filter values and a list of platform IDs.' }
  }

  const request = cleanSearchCriteria(candidate)
  return request
    ? { request, error: null }
    : { request: null, error: 'Use valid keywords and an Explore category.' }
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
  if (!expected || typeof href !== 'string') return null

  try {
    const url = new URL(href)
    const approved = new URL(expected)
    if (url.protocol !== 'https:' || url.username || url.password || url.hash ||
        url.origin !== approved.origin || url.pathname !== approved.pathname) return null

    if (method === 'website') return url.href === approved.href ? url.href : null

    for (const key of url.searchParams.keys()) {
      if (!adapter.parameters.includes(key) || url.searchParams.getAll(key).length !== 1) return null
    }
    if (adapter.parameters.some(key => !url.searchParams.get(key))) return null
    return url.href
  } catch {
    return null
  }
}

export function recommendSearchPlatforms(request) {
  const { country, location, worldwide } = request.filters
  return findOpportunityPlatforms({
    category: request.categoryId,
    location: worldwide ? '' : resolvePlatformRegion(country, location),
    recommended: true
  }).map(platform => platform.id)
}

function buildSearchDestination(platformId, adapter, active) {
  if (!adapter) return null
  const supported = Object.fromEntries(Object.entries(active).filter(([key]) => Object.hasOwn(adapter.criteria, key)))
  try {
    return validatePlatformDestination(platformId, adapter.method, adapter.build(supported))
  } catch {
    return null
  }
}

export function planPlatformSearch(request, platformId) {
  const platform = registry.get(platformId)
  if (!platform) return null

  const adapter = adapters.get(platformId)
  const website = validatePlatformDestination(platformId, 'website', platform.website)
  const fallback = website ? { method: 'website', destination: website } : null
  const active = { query: request.query, categoryId: request.categoryId, ...request.filters }
  const candidate = buildSearchDestination(platformId, adapter, active)
  const method = candidate ? adapter.method : fallback?.method ?? 'unavailable'
  const compatible = { parameters: {}, text: {} }
  const unsupported = []

  for (const [key, value] of Object.entries(active)) {
    if (!value) continue
    const support = candidate && adapter.criteria[key]
    if (support === 'parameter') compatible.parameters[key] = value
    else if (support === 'text') compatible.text[key] = value
    else unsupported.push({
      key, value,
      label: locationLabels[key] ?? EXPLORE_FILTERS[key]?.label ?? (key === 'query' ? 'Keywords' : 'Category')
    })
  }

  const explanation = method === 'keyword-search'
    ? 'Opens a web search using keywords and category terms as plain text.'
    : method === 'structured-search'
      ? 'Opens an external search with the supported platform parameters.'
      : method === 'website' ? 'Opens the official website. Apply criteria on the provider’s site.'
        : 'This platform has no approved destination.'

  return {
    platformId, method, destination: candidate || fallback?.destination || null,
    fallback, compatible, unsupported,
    explanations: [explanation, ...(unsupported.length
      ? [`Criteria kept in Explore: ${unsupported.map(item => item.label).join(', ')}.`] : [])]
  }
}

export function createExternalSearchPlan(input, preferences) {
  const { request, error } = validateSearchRequest(input, preferences)
  if (error) return { error, plan: null }

  return {
    error: null,
    plan: {
      request,
      selectedPlatforms: request.platforms,
      recommendedPlatforms: recommendSearchPlatforms(request),
      executions: request.platforms.map(platformId => planPlatformSearch(request, platformId))
    }
  }
}
