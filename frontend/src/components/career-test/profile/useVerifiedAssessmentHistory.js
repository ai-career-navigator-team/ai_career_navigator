import { useCallback, useEffect, useState } from 'react'
import { subscribeAssessmentDeletion } from '../../../services/assessment/assessmentDeletionEvents'

const unavailable = { status: 'failed', reason: 'workspace-unavailable' }

export function useVerifiedAssessmentHistory(workspaceId, service, demonstration) {
  const [listing, setListing] = useState(null)
  const [refresh, setRefresh] = useState(0)
  const response = service.isAuthorized(workspaceId) ? listing : unavailable

  useEffect(() => {
    let controller
    let active = true
    let loaded = false
    async function load() {
      loaded = false
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      try {
        const next = await service.history(workspaceId, signal)
        if (!signal.aborted) {
          loaded = next.status !== 'failed'
          setListing(next)
        }
      } catch {
        if (!signal.aborted) setListing({ status: 'failed', reason: 'storage-failure' })
      }
    }
    queueMicrotask(() => { if (active && !controller) load() })
    const onFocus = () => { if (loaded) load() }
    const onPageShow = event => { if (event.persisted) load() }
    const unsubscribe = demonstration ? undefined : subscribeAssessmentDeletion(workspaceId, load)
    window.addEventListener('focus', onFocus)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      active = false
      controller?.abort()
      unsubscribe?.()
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [workspaceId, service, refresh, demonstration])

  const reload = useCallback(() => setRefresh(value => value + 1), [])
  return { response, setListing, reload }
}
