export function createCareerMatchRequestManager() {
  let activeRequest = null
  let sequence = 0

  function begin(operation) {
    if (activeRequest) return null

    const request = Object.freeze({
      id: ++sequence,
      operation
    })

    activeRequest = request
    return request
  }

  function isCurrent(request) {
    return Boolean(request && activeRequest === request)
  }

  function finish(request) {
    if (!isCurrent(request)) return false
    activeRequest = null
    return true
  }

  function invalidate() {
    activeRequest = null
  }

  function isBusy() {
    return activeRequest !== null
  }

  return {
    begin,
    isCurrent,
    finish,
    invalidate,
    isBusy
  }
}

export function validateCareerMatchResult(result) {
  if (
    !result ||
    !Array.isArray(result.matches) ||
    !['demonstration', 'connected'].includes(result.source)
  ) {
    throw new Error('Career Match returned an invalid results format.')
  }

  const ids = new Set()

  for (const career of result.matches) {
    if (
      !career ||
      typeof career.id !== 'string' ||
      !career.id.trim() ||
      typeof career.name !== 'string' ||
      !career.name.trim() ||
      typeof career.category !== 'string' ||
      ids.has(career.id)
    ) {
      throw new Error('Career Match returned invalid career data.')
    }

    ids.add(career.id)
  }

  return result
}

export function reconcileComparisonIds(selectedIds, matches) {
  const availableIds = new Set(matches.map(career => career.id))

  return [...new Set(selectedIds)]
    .filter(id => availableIds.has(id))
    .slice(0, 3)
}
