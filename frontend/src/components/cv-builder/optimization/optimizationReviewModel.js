import { getOptimizationSuggestions } from './optimizationSuggestionsModel.js'

const identity = ['workspaceId', 'sourceId', 'operationId']

export function getReviewItems(result, context) {
  return getOptimizationSuggestions(result, context)
}

export function validReplacement(text, original) {
  return typeof text === 'string' &&
    text.trim().length > 0 &&
    text.length <= 10000 &&
    text !== original
}

export function getReviewCounts(items, decisions) {
  const counts = {
    accepted: 0,
    rejected: 0,
    pending: 0,
    edited: 0,
    guidance: 0,
  }

  for (const item of items) {
    if (item.status !== 'proposed') {
      counts.guidance++
      continue
    }

    const decision = decisions.get(item.id)

    if (decision?.status === 'accepted' &&
        validReplacement(decision.text, item.original)) {
      counts.accepted++
      if (decision.text !== item.suggested) counts.edited++
    } else if (decision?.status === 'rejected') {
      counts.rejected++
    } else {
      counts.pending++
    }
  }

  return counts
}

export function applyReview(result, context, source, decisions, confirmed) {
  const items = getReviewItems(result, context)

  if (confirmed !== true ||
      !items ||
      !(decisions instanceof Map) ||
      !source ||
      result.provenance !== 'demo' ||
      context.allowDemo !== true ||
      source.applied === true ||
      !identity.every(key => source[key] === context[key]) ||
      !source.sections ||
      typeof source.sections !== 'object' ||
      Array.isArray(source.sections)) {
    return { ok: false, error: 'Invalid or unconfirmed review.' }
  }

  const eligible = new Set(
    items.filter(item => item.status === 'proposed').map(item => item.id)
  )

  for (const [id, decision] of decisions) {
    if (!eligible.has(id) ||
        !['accepted', 'rejected'].includes(decision?.status)) {
      return { ok: false, error: 'Invalid review decision.' }
    }
  }

  const counts = getReviewCounts(items, decisions)

  if (counts.pending || !counts.accepted) {
    return {
      ok: false,
      error: 'Complete all decisions before applying.',
    }
  }

  const sections = { ...source.sections }
  const patches = []

  for (const item of items) {
    const decision = decisions.get(item.id)

    if (item.status !== 'proposed' ||
        decision?.status !== 'accepted') continue

    const original = Object.hasOwn(sections, item.sectionId)
      ? sections[item.sectionId] : null

    if (typeof original !== 'string' ||
        !validReplacement(decision.text, item.original)) {
      return {
        ok: false,
        error: 'Invalid replacement or source section.',
      }
    }

    const start = original.indexOf(item.original)

    if (start < 0 ||
        original.indexOf(item.original, start + 1) >= 0) {
      return {
        ok: false,
        error: 'Original text is missing or ambiguous.',
      }
    }

    const end = start + item.original.length

    if (patches.some(p =>
        p.section === item.sectionId &&
        start < p.end && end > p.start)) {
      return {
        ok: false,
        error: 'Overlapping changes cannot be applied.',
      }
    }

    patches.push({
      section: item.sectionId,
      start,
      end,
      text: decision.text,
    })
  }

  patches.sort((a, b) => b.start - a.start)

  for (const patch of patches) {
    const text = sections[patch.section]

    sections[patch.section] =
      text.slice(0, patch.start) +
      patch.text +
      text.slice(patch.end)
  }

  return {
    ok: true,
    workingCopy: {
      ...source,
      sections,
      provenance: 'demo',
      applied: true,
    },
    appliedCount: patches.length,
  }
}
