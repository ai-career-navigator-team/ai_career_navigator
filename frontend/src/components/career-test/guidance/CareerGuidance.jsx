import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useUser } from '../../../context/UserContext'
import { subscribeAssessmentDeletion } from '../../../services/assessment/assessmentDeletionEvents'
import { careerGuidanceService } from '../../../services/careerGuidance/careerGuidanceService'
import CareerGuidanceView from './CareerGuidanceView'

const loading = { status: 'loading' }
const unauthorized = { status: 'unavailable', reason: 'workspace-unavailable' }

export default function CareerGuidance() {
  const { cvWorkspace } = useUser()
  const [query] = useSearchParams()
  const sourceId = query.get('assessment') ?? undefined
  return (
    <CareerGuidanceRequest key={JSON.stringify([cvWorkspace, sourceId])} workspaceId={cvWorkspace} sourceId={sourceId} />
  )
}

export function CareerGuidanceRequest({ workspaceId, sourceId, service = careerGuidanceService, demonstration = false }) {
  const [revision, setRevision] = useState(0)
  const [snapshot, setSnapshot] = useState(null)
  const authorized = service.isAuthorized(workspaceId)

  useEffect(() => {
    if (!authorized || demonstration) return
    const refresh = () => setRevision(value => value + 1)
    const unsubscribe = subscribeAssessmentDeletion(workspaceId, refresh)
    function restore(event) {
      if (event.persisted) refresh()
    }
    window.addEventListener('pageshow', restore)
    return () => {
      unsubscribe()
      window.removeEventListener('pageshow', restore)
    }
  }, [authorized, demonstration, workspaceId])

  useEffect(() => {
    if (!authorized) return
    const controller = new AbortController()
    const { signal } = controller
    queueMicrotask(async () => {
      if (signal.aborted) return
      let guidance
      try {
        guidance = await service.retrieve(workspaceId, sourceId, signal)
      } catch {
        guidance = { status: 'failed' }
      }
      if (!signal.aborted && service.isAuthorized(workspaceId)) setSnapshot({ guidance, revision })
    })
    return () => controller.abort()
  }, [authorized, revision, service, sourceId, workspaceId])

  const guidance = authorized ? (snapshot?.revision === revision ? snapshot.guidance : loading) : unauthorized
  return <CareerGuidanceView
    guidance={guidance}
    demonstration={demonstration}
    workspaceId={workspaceId}
  />
}
