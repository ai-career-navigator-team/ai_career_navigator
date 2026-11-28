import { getAssessmentProgress } from './assessmentAnswers'
import { hasPreviewAssessmentVersions } from './assessmentData'
import { validateAssessmentResults } from './assessmentResultsData'
import { getAssessmentResponseDistribution } from './assessmentResponseDistribution'

function getMatchPercentage(score, methodologyVersion, demonstration) {
  // No production percentage methodology has been agreed with the backend.
  if (import.meta.env.DEV && demonstration && methodologyVersion === 'results-demo-v1' &&
    score?.unit === 'percent' && Number.isFinite(score.value) && score.value >= 0 && score.value <= 100 &&
    (!score.scale || (score.scale.min === 0 && score.scale.max === 100))) return score.value
}

export function createAssessmentResultsViewModel(completed, status, analysis, { demonstration = false } = {}) {
  const { session } = completed
  const answers = new Map(completed.answers)
  const progress = getAssessmentProgress(session, answers)
  const validated = analysis === undefined ? undefined : validateAssessmentResults(analysis, session)
  const sections = validated?.sections
  const methodologyVersion = validated?.methodologyVersion

  return {
    sessionId: session.id,
    completedAt: completed.completedAt,
    totalQuestions: progress.totalQuestions,
    answeredQuestions: progress.answeredQuestions,
    progressPercentage: progress.percentage,
    responseDistribution: getAssessmentResponseDistribution(session, answers),
    profileSummary: sections?.careerPersonality?.summary ?? null,
    careerRecommendations: sections?.careerRecommendations?.map(item => {
      const { careerId, title, shortDescription, explanations, compatibility, relevantSkills, developmentAreas } = item
      const matchPercentage = getMatchPercentage(compatibility, methodologyVersion, demonstration)
      return {
        careerId, title, shortDescription,
        explanations: explanations && [...explanations],
        compatibility: compatibility && {
          ...compatibility,
          ...(compatibility.scale && { scale: { ...compatibility.scale } })
        },
        relevantSkills: relevantSkills && [...relevantSkills],
        developmentAreas: developmentAreas && [...developmentAreas],
        ...(matchPercentage !== undefined && { matchPercentage })
      }
    }) ?? null,
    aiInsight: sections?.aiInsights?.summary ?? sections?.aiInsights?.interpretations?.[0] ?? null,
    analysis: {
      status,
      available: Boolean(validated),
      methodologyVersion,
      schemaVersion: validated?.schemaVersion
    },
    assessmentVersions: {
      schemaVersion: session.schemaVersion,
      frameworkVersion: session.frameworkVersion,
      questionSetVersion: session.questionSetVersion
    },
    actions: { download: true, retake: !demonstration },
    synthetic: demonstration || hasPreviewAssessmentVersions(session),
    demonstration
  }
}
