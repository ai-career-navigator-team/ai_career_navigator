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
