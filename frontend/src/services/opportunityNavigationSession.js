const sessionLimit = 10
const filters = {
  all: () => true,
  pending: (_, status) => !status.openedAt && !status.reviewed,
  opened: (_, status) => Boolean(status.openedAt),
  reviewed: (_, status) => status.reviewed === true,
  dynamic: execution => ['keyword-search', 'structured-search'].includes(execution.method),
  website: execution => execution.method === 'website'
}

function readSignaturePlatforms(signature) {
  if (typeof signature !== 'string' || !signature || signature.length > 6000) return null
  try {
    const parts = JSON.parse(signature)
    return Array.isArray(parts) && parts.length === 6 && parts.slice(0, 4).every(value => typeof value === 'string') &&
      Array.isArray(parts[4]) && Array.isArray(parts[5]) ? parts[5] : null
  } catch {
    return null
  }
}

export function cleanNavigationSessions(value, validIds) {
  if (!Array.isArray(value)) return []
  const seen = new Set()
  const sessions = []
  for (const entry of value) {
    const selected = readSignaturePlatforms(entry?.signature)
    if (!selected ||
        seen.has(entry.signature) || !entry.status || typeof entry.status !== 'object') continue
    const status = {}
    for (const id of validIds) {
      if (!selected.includes(id) || !Object.hasOwn(entry.status, id)) continue
      const value = entry.status[id]
      if (!value || typeof value !== 'object') continue
      const openedAt = Number.isSafeInteger(value.openedAt) && value.openedAt > 0 && value.openedAt <= 8.64e15
        ? value.openedAt : null
      const reviewed = value.reviewed === true
      if (openedAt || reviewed) status[id] = { openedAt, reviewed }
    }
    if (!Object.keys(status).length) continue
    sessions.push({ signature: entry.signature, status })
    seen.add(entry.signature)
    if (sessions.length === sessionLimit) break
  }
  return sessions
}

export function updateNavigationSession(sessions, signature, status) {
  const remaining = sessions.filter(session => session.signature !== signature)
  if (!Object.keys(status).length) return remaining
  return [{ signature, status }, ...remaining].slice(0, sessionLimit)
}

export function platformNavigationStatus(status, id) {
  return Object.hasOwn(status, id) ? status[id] : { openedAt: null, reviewed: false }
}

export function orderedSearchExecutions(plan) {
  const rank = new Map(plan.recommendedPlatforms.map((id, index) => [id, index]))
  return [...plan.executions].sort((first, second) => (
    (rank.get(first.platformId) ?? Infinity) - (rank.get(second.platformId) ?? Infinity)
  ))
}

export function filterNavigationExecutions(executions, status, filter) {
  const matches = Object.hasOwn(filters, filter) ? filters[filter] : filters.all
  return executions.filter(execution => matches(execution, platformNavigationStatus(status, execution.platformId)))
}

export function navigationCounts(executions, status) {
  const pending = filterNavigationExecutions(executions, status, 'pending').length
  return {
    total: executions.length,
    opened: filterNavigationExecutions(executions, status, 'opened').length,
    reviewed: filterNavigationExecutions(executions, status, 'reviewed').length,
    pending,
    handled: executions.length - pending
  }
}
