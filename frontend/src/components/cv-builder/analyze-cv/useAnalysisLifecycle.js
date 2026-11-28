import { useEffect, useReducer, useRef } from 'react'
import { isCVWorkspaceActive } from '../../../services/cvWorkspace'
import { analysisReducer, initialAnalysis, isAnalysisActive } from './analysisReducer'
import { normalizeAnalysisSettings } from './utils/analysisSettingsValidation'
import { validateAnalysisSource } from './utils/validateAnalysisSource'
import { validateAnalysisResult } from './analysisResultValidation'
import { freezeRecommendationData } from './recommendations/recommendationValidation'

export default function useAnalysisLifecycle({ workspaceId, enabled, readiness, selection, settings, scenario, onDocumentRejected }) {
  const [state, dispatch] = useReducer(analysisReducer, initialAnalysis)
  const current = useRef(null)
  // The CV Builder workspace is keyed by workspace ID, so this also runs on revocation.
  useEffect(() => () => {
    const run = current.current
    current.current = null
    run?.controller.abort()
  }, [workspaceId])

  async function start() {
    const normalizedSettings = normalizeAnalysisSettings(settings)
    if (!import.meta.env.DEV || !enabled || readiness !== 'ready' || current.current ||
        isAnalysisActive(state.status) || !selection || !isCVWorkspaceActive(workspaceId) ||
        !normalizedSettings) return

    const run = { id: crypto.randomUUID(), controller: new AbortController() }
    const record = selection.record
    const document = record ? {
      name: record.title || 'Untitled CV', id: record.id, source: 'saved', revision: record.updatedAt ?? record.createdAt ?? null
    } : { name: selection.file.name, source: 'upload', format: selection.format }
    const context = Object.freeze({ document: Object.freeze(document), settings: Object.freeze(normalizedSettings), selection })
    current.current = run
    dispatch({ type: 'start', id: run.id })

    const isCurrent = () => current.current === run && !run.controller.signal.aborted && isCVWorkspaceActive(workspaceId)
    function emit(event) {
      if (!isCurrent()) return
      if (event.type === 'completed' || event.type === 'partial') {
        const result = validateAnalysisResult(event.result, run.id, event.type)
        current.current = null
        if (!result || result.provenance !== 'demo') {
          dispatch({ type: 'failed', id: run.id, error: 'invalid-result' })
          return
        }
        dispatch({
          type: event.type, id: run.id,
          result: {
            ...result, recommendations: freezeRecommendationData(result.recommendations),
            context: Object.freeze({ ...context, syntheticApplication: run.syntheticApplication })
          }
        })
        return
      }
      if (event.type === 'failed') current.current = null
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
      if (scenario === 'recommendations-application') {
        const { createSyntheticApplication } = await import('./development/syntheticApplication')
        if (!isCurrent()) return
        run.syntheticApplication = createSyntheticApplication(workspaceId)
      }
      if (!isCurrent()) return
      await runMockAnalysis({ scenario, operationId: run.id, signal: run.controller.signal, emit })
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
