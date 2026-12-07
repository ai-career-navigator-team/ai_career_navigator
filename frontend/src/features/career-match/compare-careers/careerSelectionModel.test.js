import assert from 'node:assert/strict'
import test from 'node:test'

import {
  DEMO_CAREERS
} from '../my-matches/mockCareerData.js'

import {
  createCareerCatalog,
  DEMO_CAREER_CATALOG,
  getCareerCategories,
  searchCareerCatalog
} from './careerCatalogModel.js'

import {
  createEmptyCareerSlots,
  normalizeCareerSlots,
  getSelectedCareerIds,
  selectCareerForSlot,
  removeCareerFromSlot,
  clearCareerSelection,
  getCareerSlotDetails,
  getExcludedCareerIds,
  getCareerSelectionState
} from './careerSelectionModel.js'

const catalog = DEMO_CAREER_CATALOG

const A = 'ai-engineer'
const B = 'ai-product-manager'
const C = 'ui-ux-designer'
const D = 'frontend-developer'

test('catalog reuses every existing career', () => {
  assert.equal(catalog.length, 26)

  assert.deepEqual(
    new Set(catalog.map(career => career.id)),
    new Set(DEMO_CAREERS.map(career => career.id))
  )
})

test('catalog excludes personal compatibility data', () => {
  for (const career of catalog) {
    assert.deepEqual(
      Object.keys(career).sort(),
      [
        'id', 'name', 'category',
        'description', 'keywords', 'icon'
      ].sort()
    )
  }
})

test('catalog and its records are immutable', () => {
  assert.ok(Object.isFrozen(catalog))

  assert.ok(catalog.every(career =>
    Object.isFrozen(career) &&
    Object.isFrozen(career.keywords)
  ))
})

test('catalog is alphabetical', () => {
  const names = catalog.map(career => career.name)

  assert.deepEqual(
    names,
    [...names].sort((a, b) =>
      a.localeCompare(b, 'en')
    )
  )
})

test('catalog contains eight categories', () => {
  assert.equal(getCareerCategories().length, 8)
})

test('catalog rejects duplicate IDs', () => {
  assert.throws(() =>
    createCareerCatalog([
      DEMO_CAREERS[0],
      DEMO_CAREERS[0]
    ])
  )
})

test('catalog rejects malformed records', () => {
  assert.throws(() => createCareerCatalog(null))
  assert.throws(() => createCareerCatalog([{}]))
  assert.throws(() => createCareerCatalog([null]))
})

test('catalog supports empty data', () => {
  assert.deepEqual(createCareerCatalog([]), [])
  assert.deepEqual(getCareerCategories([]), [])
})

test('search is case insensitive and trims whitespace', () => {
  const results = searchCareerCatalog(catalog, {
    search: '  AI ENGINEER  '
  })

  assert.ok(results.some(career => career.id === A))
})

test('search covers descriptions', () => {
  const results = searchCareerCatalog(catalog, {
    search: 'solve practical problems'
  })

  assert.ok(results.some(career => career.id === A))
})

test('search covers keywords', () => {
  const results = searchCareerCatalog(catalog, {
    search: 'incident response'
  })

  assert.ok(results.some(career =>
    career.id === 'cybersecurity-analyst'
  ))
})

test('search handles multiple tokens', () => {
  const results = searchCareerCatalog(catalog, {
    search: 'engineer artificial intelligence'
  })

  assert.ok(results.some(career => career.id === A))
})

test('search and category filters work together', () => {
  const results = searchCareerCatalog(catalog, {
    search: 'engineer',
    category: 'AI & Data'
  })

  assert.ok(results.length > 0)

  assert.ok(results.every(career =>
    career.category === 'AI & Data'
  ))
})

test('search excludes already selected careers', () => {
  const results = searchCareerCatalog(catalog, {
    excludedIds: [A, B]
  })

  assert.equal(results.length, 24)
  assert.ok(results.every(career =>
    ![A, B].includes(career.id)
  ))
})

test('search supports no results', () => {
  assert.deepEqual(
    searchCareerCatalog(catalog, {
      search: 'nonexistent-career-xyz'
    }),
    []
  )
})

test('empty search returns the complete catalog', () => {
  assert.deepEqual(
    searchCareerCatalog(catalog),
    catalog
  )
})

test('new selection has three independent empty slots', () => {
  const first = createEmptyCareerSlots()
  const second = createEmptyCareerSlots()

  assert.deepEqual(first, [null, null, null])
  assert.notEqual(first, second)
})

test('selection adds careers to specific slots', () => {
  assert.deepEqual(
    selectCareerForSlot(
      [null, null, null],
      1,
      A
    ),
    {
      slots: [null, A, null],
      reason: 'added'
    }
  )
})

test('selection does not mutate its input', () => {
  const slots = Object.freeze([A, null, null])

  const result = selectCareerForSlot(slots, 1, B)

  assert.deepEqual(slots, [A, null, null])
  assert.deepEqual(result.slots, [A, B, null])
})

test('selection prevents duplicate careers', () => {
  assert.deepEqual(
    selectCareerForSlot([A, B, null], 2, A),
    {
      slots: [A, B, null],
      reason: 'already-selected'
    }
  )
})

test('selection rejects unknown careers', () => {
  assert.equal(
    selectCareerForSlot(
      [A, B, null],
      2,
      'unknown'
    ).reason,
    'invalid-career'
  )
})

test('selection rejects invalid slot indices', () => {
  for (const index of [-1, 3, 0.5, NaN, '1']) {
    assert.equal(
      selectCareerForSlot(
        [A, B, C],
        index,
        D
      ).reason,
      'invalid-slot'
    )
  }
})

test('replacement works when all slots are occupied', () => {
  assert.deepEqual(
    selectCareerForSlot([A, B, C], 1, D),
    {
      slots: [A, D, C],
      reason: 'replaced'
    }
  )
})

test('replacement cannot duplicate another slot', () => {
  assert.deepEqual(
    selectCareerForSlot([A, B, C], 1, A),
    {
      slots: [A, B, C],
      reason: 'already-selected'
    }
  )
})

test('selecting the same career is unchanged', () => {
  assert.equal(
    selectCareerForSlot([A, B, C], 1, B).reason,
    'unchanged'
  )
})

test('removal preserves other slot positions', () => {
  assert.deepEqual(
    removeCareerFromSlot([A, B, C], 1),
    {
      slots: [A, null, C],
      reason: 'removed'
    }
  )
})

test('removal handles empty and invalid slots', () => {
  assert.equal(
    removeCareerFromSlot([A, null, C], 1).reason,
    'unchanged'
  )

  assert.equal(
    removeCareerFromSlot([A, B, C], 4).reason,
    'invalid-slot'
  )
})

test('clear selection resets all three slots', () => {
  assert.deepEqual(
    clearCareerSelection(),
    [null, null, null]
  )
})

test('normalization removes stale and duplicate IDs', () => {
  assert.deepEqual(
    normalizeCareerSlots([A, A, 'unknown']),
    [A, null, null]
  )
})

test('normalization enforces three slots', () => {
  assert.deepEqual(
    normalizeCareerSlots([A, B, C, D]),
    [A, B, C]
  )
})

test('normalization handles invalid input', () => {
  assert.deepEqual(
    normalizeCareerSlots(null),
    [null, null, null]
  )
})

test('selected IDs preserve slot order', () => {
  assert.deepEqual(
    getSelectedCareerIds([C, null, A]),
    [C, A]
  )
})

test('slot details resolve career metadata', () => {
  const result = getCareerSlotDetails([A, null, B])

  assert.equal(result[0].career.id, A)
  assert.equal(result[1].career, null)
  assert.equal(result[2].career.id, B)
})

test('replacement excludes careers from other slots only', () => {
  assert.deepEqual(
    getExcludedCareerIds([A, B, C], 1),
    [A, C]
  )
})

test('zero or one career cannot be compared', () => {
  for (const slots of [
    [null, null, null],
    [A, null, null]
  ]) {
    const state = getCareerSelectionState(slots)

    assert.equal(state.canCompare, false)
    assert.equal(state.request, null)
  }
})

test('two careers produce a valid comparison request', () => {
  const state = getCareerSelectionState([A, null, B])

  assert.equal(state.canCompare, true)
  assert.equal(state.selectedCount, 2)
  assert.equal(state.remainingCount, 1)

  assert.deepEqual(
    state.request,
    { careerIds: [A, B] }
  )
})

test('three careers produce a valid comparison request', () => {
  const state = getCareerSelectionState([A, B, C])

  assert.equal(state.canCompare, true)
  assert.equal(state.selectedCount, 3)
  assert.equal(state.remainingCount, 0)

  assert.deepEqual(
    state.request,
    { careerIds: [A, B, C] }
  )
})

test('duplicate selections cannot satisfy minimum count', () => {
  const state = getCareerSelectionState([A, A, null])

  assert.equal(state.selectedCount, 1)
  assert.equal(state.canCompare, false)
})

test('unavailable personal scores do not prevent comparison', () => {
  const state = getCareerSelectionState([
    A,
    'environmental-engineer',
    null
  ])

  assert.equal(state.canCompare, true)
})

test('catalog changes invalidate unavailable selections', () => {
  const reducedCatalog = catalog.filter(
    career => career.id === A
  )

  const state = getCareerSelectionState(
    [A, B, C],
    reducedCatalog
  )

  assert.deepEqual(state.slots, [A, null, null])
  assert.equal(state.canCompare, false)
})

test('comparison does not mutate original demo records', () => {
  const original = structuredClone(DEMO_CAREERS)

  createCareerCatalog(DEMO_CAREERS)

  selectCareerForSlot([A, B, C], 1, D)

  assert.deepEqual(DEMO_CAREERS, original)
})
