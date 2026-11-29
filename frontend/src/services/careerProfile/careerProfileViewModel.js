import { validateAssessmentResults } from '../assessment/assessmentResultsData'

export const profileSections = Object.freeze([
  'careerPersonality', 'riasecProfile', 'interestsAndStrengths', 'workPreferences', 'aiInsights'
])

export function createCareerProfileViewModel(completed, status, analysis, { demonstration = false } = {}) {
  const { session, completedAt } = completed
  const validated = analysis === undefined ? undefined : validateAssessmentResults(analysis, session)
  const sections = Object.fromEntries(profileSections.map(name => [
    name, validated?.sections?.[name] ? structuredClone(validated.sections[name]) : null
  ]))
  return {
    sessionId: session.id,
    completedAt,
    versions: {
      schema: session.schemaVersion, framework: session.frameworkVersion, questions: session.questionSetVersion,
      analysis: validated?.schemaVersion, methodology: validated?.methodologyVersion
    },
    status,
    partial: status === 'ready' && profileSections.some(name =>
      !sections[name] || Object.values(sections[name]).every(value =>
        Array.isArray(value) ? value.length === 0 : typeof value === 'object' && Object.keys(value).length === 0)),
    sections,
    actions: { download: false, retake: true },
    demonstration
  }
}
