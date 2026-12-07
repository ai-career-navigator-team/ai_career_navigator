import { DEMO_CAREERS } from '../my-matches/mockCareerData.js'
import { normalizeCareerMatch } from '../my-matches/careerMatchDataModel.js'

export function createCareerCatalog(records) {
  if (!Array.isArray(records)) {
    throw new TypeError('Career catalog must be an array.')
  }

  const ids = new Set()

  const catalog = records.map(record => {
    const career = normalizeCareerMatch(
      record,
      'demonstration'
    )

    if (ids.has(career.id)) {
      throw new TypeError('Duplicate career ID.')
    }

    ids.add(career.id)

    return Object.freeze({
      id: career.id,
      name: career.name,
      category: career.category,
      description: career.description,
      keywords: Object.freeze([...career.keywords]),
      icon: career.icon
    })
  })

  return Object.freeze(
    catalog.sort((first, second) =>
      first.name.localeCompare(second.name, 'en') ||
      first.id.localeCompare(second.id, 'en')
    )
  )
}

export const DEMO_CAREER_CATALOG =
  createCareerCatalog(DEMO_CAREERS)

export function getCareerCategories(
  catalog = DEMO_CAREER_CATALOG
) {
  return [...new Set(
    catalog.map(career => career.category)
  )].sort((first, second) =>
    first.localeCompare(second, 'en')
  )
}

function normalizeSearch(value) {
  return typeof value === 'string'
    ? value
        .normalize('NFKD')
        .replace(/\p{M}/gu, '')
        .toLocaleLowerCase('en')
        .trim()
    : ''
}

export function searchCareerCatalog(
  catalog = DEMO_CAREER_CATALOG,
  {
    search = '',
    category = 'all',
    excludedIds = []
  } = {}
) {
  const tokens = normalizeSearch(search)
    .split(/\s+/)
    .filter(Boolean)

  const excluded = new Set(excludedIds)

  return catalog.filter(career => {
    if (excluded.has(career.id)) return false

    if (
      category !== 'all' &&
      career.category !== category
    ) {
      return false
    }

    const searchable = normalizeSearch([
      career.name,
      career.category,
      career.description,
      ...career.keywords
    ].join(' '))

    return tokens.every(token =>
      searchable.includes(token)
    )
  })
}
