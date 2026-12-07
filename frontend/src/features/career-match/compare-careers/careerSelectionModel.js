import {
  MAX_CAREER_COMPARISON_SELECTION,
  addCareerToComparison,
  resolveCareerComparisonSelection,
  createCareerComparisonRequest
} from '../my-matches/careerComparisonUtils.js'

import {
  DEMO_CAREER_CATALOG
} from './careerCatalogModel.js'

export const CAREER_SLOT_COUNT =
  MAX_CAREER_COMPARISON_SELECTION

export function createEmptyCareerSlots() {
  return Array(CAREER_SLOT_COUNT).fill(null)
}

function isValidSlotIndex(index) {
  return Number.isInteger(index) &&
    index >= 0 &&
    index < CAREER_SLOT_COUNT
}

export function normalizeCareerSlots(
  slots,
  catalog = DEMO_CAREER_CATALOG
) {
  const normalized = createEmptyCareerSlots()

  if (!Array.isArray(slots)) {
    return normalized
  }

  const available = new Set(
    catalog.map(career => career.id)
  )

  const selected = new Set()

  for (let index = 0; index < CAREER_SLOT_COUNT; index++) {
    const id = slots[index]

    if (
      typeof id === 'string' &&
      available.has(id) &&
      !selected.has(id)
    ) {
      normalized[index] = id
      selected.add(id)
    }
  }

  return normalized
}

export function getSelectedCareerIds(
  slots,
  catalog = DEMO_CAREER_CATALOG
) {
  return normalizeCareerSlots(slots, catalog)
    .filter(id => id !== null)
}

export function selectCareerForSlot(
  slots,
  index,
  careerId,
  catalog = DEMO_CAREER_CATALOG
) {
  const current = normalizeCareerSlots(slots, catalog)

  if (!isValidSlotIndex(index)) {
    return {
      slots: current,
      reason: 'invalid-slot'
    }
  }

  if (current[index] === careerId && careerId !== null) {
    return {
      slots: current,
      reason: 'unchanged'
    }
  }

  const otherIds = current.filter(
    (id, slotIndex) =>
      id !== null && slotIndex !== index
  )

  const result = addCareerToComparison(
    otherIds,
    careerId,
    catalog
  )

  if (result.reason !== 'added') {
    return {
      slots: current,
      reason: result.reason
    }
  }

  const updated = [...current]
  updated[index] = careerId

  return {
    slots: updated,
    reason: current[index] === null
      ? 'added'
      : 'replaced'
  }
}

export function removeCareerFromSlot(
  slots,
  index,
  catalog = DEMO_CAREER_CATALOG
) {
  const current = normalizeCareerSlots(slots, catalog)

  if (!isValidSlotIndex(index)) {
    return {
      slots: current,
      reason: 'invalid-slot'
    }
  }

  if (current[index] === null) {
    return {
      slots: current,
      reason: 'unchanged'
    }
  }

  const updated = [...current]
  updated[index] = null

  return {
    slots: updated,
    reason: 'removed'
  }
}

export function clearCareerSelection() {
  return createEmptyCareerSlots()
}

export function getCareerSlotDetails(
  slots,
  catalog = DEMO_CAREER_CATALOG
) {
  const byId = new Map(
    catalog.map(career => [career.id, career])
  )

  return normalizeCareerSlots(slots, catalog)
    .map((id, index) => ({
      index,
      career: id === null
        ? null
        : byId.get(id)
    }))
}

export function getExcludedCareerIds(
  slots,
  activeIndex,
  catalog = DEMO_CAREER_CATALOG
) {
  return normalizeCareerSlots(slots, catalog)
    .filter((id, index) =>
      id !== null && index !== activeIndex
    )
}

export function getCareerSelectionState(
  slots,
  catalog = DEMO_CAREER_CATALOG
) {
  const normalized = normalizeCareerSlots(
    slots,
    catalog
  )

  const careerIds = normalized.filter(
    id => id !== null
  )

  const selection = resolveCareerComparisonSelection(
    careerIds,
    catalog
  )

  return {
    slots: normalized,
    careerIds,
    selectedCount: careerIds.length,
    remainingCount: CAREER_SLOT_COUNT - careerIds.length,
    canCompare: selection.isValid,
    reason: selection.reason,
    request: createCareerComparisonRequest(
      careerIds,
      catalog
    )
  }
}
