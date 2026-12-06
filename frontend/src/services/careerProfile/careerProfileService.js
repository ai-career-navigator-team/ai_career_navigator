import { isCVWorkspaceActive } from '../cvWorkspace'
import { assessmentRepository } from '../assessment/assessmentRepository'
import { assessmentResultsService } from '../assessment/assessmentResultsService'
import { compareCareerProfiles, prepareProfileEvolution } from './careerProfileComparison'
import { createCareerProfileViewModel } from './careerProfileViewModel'

const unavailable = reason => ({ status: 'failed', reason, retryable: reason === 'storage-failure' })
const newestFirst = (a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt) ||
  (a.sessionId < b.sessionId ? -1 : Number(a.sessionId !== b.sessionId))

export function createCareerProfileService({
  listCompleted = assessmentRepository.listCompleted,
  results = assessmentResultsService,
  isWorkspaceActive = isCVWorkspaceActive,
  resolveScale
} = {}) {
  function authorized(workspaceId, signal) {
    signal?.throwIfAborted()
    return isWorkspaceActive(workspaceId)
  }

  async function history(workspaceId, signal) {
    if (!authorized(workspaceId, signal)) return unavailable('workspace-unavailable')
    try {
      const { assessments, incompatibleCount } = await listCompleted(workspaceId, signal)
      if (!authorized(workspaceId, signal)) return unavailable('workspace-unavailable')
      const entries = [...assessments].sort(newestFirst)
      return {
        status: entries.length ? 'ready' : incompatibleCount ? 'incompatible' : 'empty',
        entries, incompatibleCount
      }
    } catch {
      return unavailable(authorized(workspaceId, signal) ? 'storage-failure' : 'workspace-unavailable')
    }
  }

  async function retrieve(workspaceId, sessionId, signal) {
    if (!authorized(workspaceId, signal)) return unavailable('workspace-unavailable')
    const result = await results.retrieve(workspaceId, sessionId, signal, (completed, status, analysis, options) =>
      createCareerProfileViewModel(completed, status, analysis, { ...options, resolveScale }))
    if (!authorized(workspaceId, signal)) return unavailable('workspace-unavailable')
    const { status, reason, retryable, viewModel: profile, completion, retake } = result
    return { status, reason, retryable, profile, completion, retake }
  }

  return {
    isAuthorized: isWorkspaceActive,
    history,
    retrieve,
    async current(workspaceId, signal, sessionId) {
      const listing = await history(workspaceId, signal)
      const selected = sessionId === undefined ? listing.entries?.[0] : listing.entries?.find(entry => entry.sessionId === sessionId)
      if (sessionId !== undefined && listing.entries && !selected) {
        return { ...unavailable('missing-record'), history: listing }
      }
      if (listing.status !== 'ready') return listing
      const result = await retrieve(workspaceId, selected.sessionId, signal)
      if (!authorized(workspaceId, signal) || result.reason === 'workspace-unavailable') return unavailable('workspace-unavailable')
      return { ...result, history: listing, selected }
    },
    async compare(workspaceId, leftId, rightId, signal) {
      if (!authorized(workspaceId, signal)) return unavailable('workspace-unavailable')
      if (leftId === rightId) return { status: 'same-assessment' }
      const [left, right] = await Promise.all([retrieve(workspaceId, leftId, signal), retrieve(workspaceId, rightId, signal)])
      if (!authorized(workspaceId, signal)) return unavailable('workspace-unavailable')
      if ([left, right].some(side => side.reason === 'workspace-unavailable')) return unavailable('workspace-unavailable')
      if ([left, right].some(side => side.reason === 'storage-failure')) return unavailable('storage-failure')
      if ([left, right].some(side => ['missing-record', 'incompatible-record'].includes(side.reason))) {
        return unavailable('missing-record')
      }
      try {
        if (results.isDeleted && (await Promise.all([leftId, rightId].map(id =>
          results.isDeleted(workspaceId, id, signal)))).some(Boolean)) return unavailable('missing-record')
      } catch {
        return unavailable(authorized(workspaceId, signal) ? 'storage-failure' : 'workspace-unavailable')
      }
      if (!authorized(workspaceId, signal)) return unavailable('workspace-unavailable')
      return { ...compareCareerProfiles(left.profile, right.profile, resolveScale), left, right }
    },
    async evolution(workspaceId, sessionIds, signal) {
      const listing = await history(workspaceId, signal)
      if (!listing.entries) return listing
      const selected = new Set(sessionIds)
      const entries = []
      // Callers choose a window of history; the initial profile load never fetches the whole timeline.
      for (const entry of listing.entries) {
        if (!selected.has(entry.sessionId)) continue
        const { status, profile, reason } = await retrieve(workspaceId, entry.sessionId, signal)
        if (!authorized(workspaceId, signal)) return unavailable('workspace-unavailable')
        if (reason === 'workspace-unavailable' || reason === 'storage-failure') return unavailable(reason)
        if (reason === 'missing-record' || reason === 'incompatible-record') continue
        entries.push({ sessionId: entry.sessionId, completedAt: entry.completedAt, status: reason ?? status, profile })
      }
      if (!results.isDeleted) return prepareProfileEvolution(entries, resolveScale)
      try {
        const deleted = await Promise.all(entries.map(entry => results.isDeleted(workspaceId, entry.sessionId, signal)))
        if (!authorized(workspaceId, signal)) return unavailable('workspace-unavailable')
        return prepareProfileEvolution(entries.filter((_entry, index) => !deleted[index]), resolveScale)
      } catch {
        return unavailable(authorized(workspaceId, signal) ? 'storage-failure' : 'workspace-unavailable')
      }
    }
  }
}

export const careerProfileService = createCareerProfileService()
