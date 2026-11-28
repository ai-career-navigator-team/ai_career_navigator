import { createMockResult } from './mockAnalysisResults.js'
import { analysisStages } from '../analysisReducer.js'

function waitForStep(ms, signal) {
  if (signal.aborted) return Promise.resolve(false)
  return new Promise(resolve => {
    const finish = result => {
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
      resolve(result)
    }
    const abort = () => finish(false)
    const timer = setTimeout(() => finish(true), ms)
    signal.addEventListener('abort', abort, { once: true })
  })
}

// Synthetic lifecycle events only. This adapter never receives document or settings data.
export async function runMockAnalysis({ scenario, operationId, signal, emit, delayMs = 900 }) {
  const pause = async (multiplier = 1) => {
    const continued = await waitForStep(delayMs * multiplier, signal)
    if (!continued && scenario === 'late') {
      emit({ type: 'completed', result: createMockResult(operationId, 'completed') })
    }
    return continued
  }

  emit({ type: 'queued' })
  if (!await pause(scenario === 'queued' || scenario === 'late' ? 4 : 1)) return
  if (scenario === 'network' || scenario === 'timeout') {
    emit({ type: 'failed', error: scenario })
    return
  }

  emit({ type: 'running' })
  for (let stage = 0; stage < analysisStages.length; stage++) {
    emit({
      type: 'stage', stage,
      stageBased: scenario === 'stages',
      progress: ['indeterminate', 'stages'].includes(scenario) ? null : Math.round(stage / analysisStages.length * 100)
    })
    if (!await pause()) return
    if ((scenario === 'processing' && stage === 2) || (scenario === 'unreadable' && stage === 1)) {
      emit({ type: 'failed', error: scenario })
      return
    }
    if (scenario === 'partial' && stage === 3) {
      emit({ type: 'partial', result: createMockResult(operationId, 'partial') })
      return
    }
  }
  const findingsVariant = scenario.startsWith('feedback-') ? scenario.slice('feedback-'.length) : undefined
  const sectionsVariant = scenario.startsWith('sections-') ? scenario.slice('sections-'.length) : undefined
  const recommendationVariant = scenario.startsWith('recommendations-') ? scenario.slice('recommendations-'.length) : undefined
  const result = createMockResult(operationId, 'completed', findingsVariant, sectionsVariant ?? (recommendationVariant === 'custom' ? 'custom' : undefined), recommendationVariant)
  if (scenario === 'malformed') result.overall.score = 101
  emit({ type: 'completed', result })
}
