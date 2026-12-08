export const ORGANIZATION_CATEGORIES = Object.freeze([
  ['companies', 'Companies & Startups', 'Explore employers and innovative businesses.'],
  ['universities', 'Universities', 'Discover higher education institutions.'],
  ['research', 'Research Institutions', 'Explore laboratories and research centers.'],
  ['nonprofits', 'NGOs & Nonprofits', 'Discover mission-driven organizations.'],
  ['government', 'Government Institutions', 'Explore public-sector institutions.'],
  ['international', 'International Organizations', 'Discover organizations working across borders.'],
  ['training', 'Training & Education Centers', 'Explore professional learning providers.'],
  ['associations', 'Professional Associations', 'Discover professional communities.']
].map(([id, name, description]) => Object.freeze({ id, name, description })))

export function selectOrganizationCategory(value) {
  return ORGANIZATION_CATEGORIES.find(item => item.id === value) ?? null
}

export function organizationCategoryUrl(value) {
  const category = selectOrganizationCategory(value)
  return '/job-finder/organizations' + (category ? '?' + new URLSearchParams({ category: category.id }) : '')
}

export const ORGANIZATION_SEARCH_FIELDS = Object.freeze(['query', 'country', 'city', 'industry'])
export function normalizeOrganizationSearch(input = {}) {
  const result = { category: selectOrganizationCategory(input.category)?.id ?? '' }
  for (const field of ORGANIZATION_SEARCH_FIELDS) {
    const value = input[field] ?? ''
    if (typeof value !== 'string' || /[\p{Cc}\p{Cf}]/u.test(value) || value.length > 160) return null
    result[field] = value.normalize('NFKC').trim().replace(/\s+/gu, ' ')
    if (result[field].length > 160) return null
  }
  return result
}
export function readOrganizationSearch(params) {
  return normalizeOrganizationSearch(Object.fromEntries(['category', ...ORGANIZATION_SEARCH_FIELDS].map(key => [key, params.get(key) ?? ''])))
}
export function organizationSearchUrl(input) {
  const criteria = normalizeOrganizationSearch(input)
  if (!criteria) return null
  return '/job-finder/organizations' + (Object.values(criteria).some(Boolean) ? '?' + new URLSearchParams(Object.entries(criteria).filter(([,value]) => value)) : '')
}
export function prepareOrganizationSearch(input) {
  const criteria = normalizeOrganizationSearch(input)
  if (!criteria) return null
  const query = [criteria.query, selectOrganizationCategory(criteria.category)?.name, criteria.industry, criteria.city, criteria.country].filter(Boolean).join(' ') || 'organizations official websites'
  const url = new URL('https://www.google.com/search')
  url.searchParams.set('q', query)
  return { criteria, query, destination: url.href }
}
