import { useEffect, useReducer, useRef } from 'react'
import { isCVWorkspaceActive } from '../../../services/cvWorkspace'
import { analysisReducer, initialAnalysis, isAnalysisActive } from './analysisReducer'
import { normalizeAnalysisSettings } from './utils/analysisSettingsValidation'
import { validateAnalysisSource } from './utils/validateAnalysisSource'

const terminalEvents = new Set(['completed', 'partial', 'failed'])

export default function useAnalysisLifecycle({ workspaceId, enabled, readiness, selection, settings, scenario, onDocumentRejected }) {
  const [state, dispatch] = useReducer(analysisReducer, initialAnalysis)
  const current = useRef(null)

  useEffect(() => () => {
    const run = current.current
    current.current = null
    run?.controller.abort()
  }, [workspaceId])

  async function start() {
    if (!import.meta.env.DEV || !enabled || readiness !== 'ready' || current.current ||
        isAnalysisActive(state.status) || !selection || !isCVWorkspaceActive(workspaceId) ||
        !normalizeAnalysisSettings(settings)) return

    const run = { id: crypto.randomUUID(), controller: new AbortController() }
    current.current = run
    dispatch({ type: 'start', id: run.id })

    const isCurrent = () => current.current === run && !run.controller.signal.aborted && isCVWorkspaceActive(workspaceId)
    function emit(event) {
      if (!isCurrent()) return
      if (terminalEvents.has(event.type)) current.current = null
      dispatch({ ...event, id: run.id })
    }

    try {
      const error = await validateAnalysisSource(selection, workspaceId)
      if (!isCurrent()) return
      if (error) {
        onDocumentRejected()
        emit({ type: 'failed', error })
        return
      }

      const { runMockAnalysis } = await import('./development/mockAnalysisService')
      if (!isCurrent()) return
      await runMockAnalysis({ scenario, signal: run.controller.signal, emit })
    } catch {
      emit({ type: 'failed', error: 'processing' })
    }
  }

  function cancel() {
    const run = current.current
    if (!run || !isCVWorkspaceActive(workspaceId)) return

    current.current = null
    dispatch({ type: 'cancelling', id: run.id })
    run.controller.abort()
    dispatch({ type: 'cancelled', id: run.id })
  }

  return { state, start, cancel, reset: () => dispatch({ type: 'reset' }) }
}
