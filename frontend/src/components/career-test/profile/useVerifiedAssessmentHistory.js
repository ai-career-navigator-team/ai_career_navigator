import { useCallback, useEffect, useRef, useState } from 'react'
import { subscribeAssessmentDeletion } from '../../../services/assessment/assessmentDeletionEvents'

const unavailable = { status: 'failed', reason: 'workspace-unavailable' }

export function useVerifiedAssessmentHistory(workspaceId, service, demonstration) {
  const [snapshot, setSnapshot] = useState({ listing: null, revision: 0 })
  const refresh = useRef(null)
  const response = service.isAuthorized(workspaceId) ? snapshot.listing : unavailable

  useEffect(() => {
    let controller
    let active = true
    let latest
    let reading
    async function load(mode) {
      if (reading && (mode === 'background' || (mode === 'retry' && reading === 'retry'))) return
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      reading = mode
      if (mode !== 'background') {
        setSnapshot(previous => ({ listing: null, revision: previous.revision + 1 }))
      }
      let next
      try {
        next = await service.history(workspaceId, signal)
      } catch {
        next = { status: 'failed', reason: 'storage-failure', retryable: true }
      }
      if (!active || signal.aborted) return
      reading = undefined
      latest = service.isAuthorized(workspaceId) ? next : unavailable
      const verified = latest
      setSnapshot(previous => {
        if (mode === 'background' && JSON.stringify(previous.listing) === JSON.stringify(verified)) return previous
        return { listing: verified, revision: previous.revision + 1 }
      })
    }
    refresh.current = load
    queueMicrotask(() => { if (active && !controller) void load('initial') })
    const onFocus = () => { if (latest && latest.status !== 'failed') void load('background') }
    const onPageShow = event => { if (event.persisted) void load('background') }
    const unsubscribe = demonstration ? undefined : subscribeAssessmentDeletion(workspaceId, id => {
      if (!latest || latest.entries?.some(entry => entry.sessionId === id)) void load('invalidate')
    })
    window.addEventListener('focus', onFocus)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      active = false
      refresh.current = null
      controller?.abort()
      unsubscribe?.()
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [workspaceId, service, demonstration])

  const reload = useCallback(() => { void refresh.current?.('retry') }, [])
  const setListing = useCallback(update => {
    setSnapshot(previous => ({ listing: update(previous.listing), revision: previous.revision + 1 }))
  }, [])
  return { response, setListing, reload, revision: snapshot.revision }
}
