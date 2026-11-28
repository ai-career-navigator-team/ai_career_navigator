export const initialAnalysis = { status: 'setup', id: null, stage: 0, progress: null, error: null }
export const analysisStages = [
  'Validating your document',
  'Extracting CV content',
  'Checking ATS compatibility',
  'Evaluating content and skills',
  'Generating personalized recommendations',
  'Preparing your analysis report'
]

const activeStates = ['submitting', 'queued', 'running', 'cancelling']
export const isAnalysisActive = status => activeStates.includes(status)
export const validProgress = value => Number.isFinite(value) && value >= 0 && value <= 100 ? value : null

export function analysisReducer(state, action) {
  if (action.type === 'start') {
    return !isAnalysisActive(state.status) && action.id && action.id !== state.id
      ? { ...initialAnalysis, id: action.id, status: 'submitting' } : state
  }
  if (action.type === 'reset') return isAnalysisActive(state.status) ? state : initialAnalysis
  if (!state.id || action.id !== state.id) return state

  switch (action.type) {
    case 'queued':
      return state.status === 'submitting' ? { ...state, status: 'queued' } : state
    case 'running':
      return ['submitting', 'queued'].includes(state.status) ? { ...state, status: 'running' } : state
    case 'stage':
      return state.status === 'running' && Number.isInteger(action.stage) &&
        action.stage >= state.stage && action.stage < analysisStages.length
        ? { ...state, stage: action.stage, progress: validProgress(action.progress), stageBased: action.stageBased === true }
        : state
    case 'completed':
    case 'partial':
      return state.status === 'running' && action.result?.operationId === state.id
        ? { ...state, status: action.type, result: action.result } : state
    case 'failed':
      return ['submitting', 'queued', 'running'].includes(state.status)
        ? { ...state, status: 'failed', error: action.error, failedStage: state.status === 'running' ? state.stage : null }
        : state
    case 'cancelling':
      return ['submitting', 'queued', 'running'].includes(state.status) ? { ...state, status: 'cancelling' } : state
    case 'cancelled':
      return state.status === 'cancelling' ? { ...state, status: 'cancelled' } : state
    default:
      return state
  }
}
