import { hasPreviewAssessmentVersions, validateAssessmentSession } from './assessmentData'

async function getAdapter() {
  if (import.meta.env.DEV) return import('./assessmentPreviewAdapter')

  throw new Error('Assessment generation is unavailable.')
}

// The provisional adapter returns a generated session ID, then its question set.
export async function requestAssessment() {
  const adapter = await getAdapter()
  return adapter.requestAssessment()
}

export async function getAssessment(id) {
  const adapter = await getAdapter()
  const session = validateAssessmentSession(await adapter.getAssessment(id))
  if (session.id !== id || !hasPreviewAssessmentVersions(session)) {
    throw new Error('Invalid assessment session data.')
  }
  return session
}
