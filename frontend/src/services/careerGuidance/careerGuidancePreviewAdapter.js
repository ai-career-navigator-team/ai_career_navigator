import { guidanceSchemaVersion } from './careerGuidanceData'
import { createCareerGuidanceService } from './careerGuidanceService'

const workspaceId = 'isolated-career-guidance-demo'
const scenarios = new Set(['empty', 'overview', 'partial', 'unavailable'])
const assessment = { sessionId: 'guidance-fixture-assessment', completedAt: '2026-09-30T12:00:00Z' }
const versions = { framework: 'preview-1', questions: 'preview-1', methodology: 'guidance-fixture-methodology' }
const complete = {
  summary: 'Start by exploring roles that combine research and problem-solving, then choose a small project to test that direction.',
  careerPaths: [{ id: 'research', title: 'User research', description: 'Explore how people use products and what gets in their way.' }],
  goals: [{ id: 'practice', title: 'Run a small research project', description: 'Choose a question you can investigate this month.' }],
  skills: [{ id: 'interviewing', title: 'Interviewing', description: 'Practice asking open questions and summarizing what you hear.' }],
  actionPlan: [{ id: 'first-step', title: 'Write an interview guide' }],
  learningResources: [
    { id: 'workshop', title: 'Introductory research methods workshop', category: 'workshop', provider: 'Demo provider' },
    { id: 'course', title: 'Research practice course', category: 'course', url: 'https://example.org/course' }
  ],
  advisor: [{ id: 'demo-advice', title: 'Explore your next steps', description: 'Synthetic advisor example.' }],
  history: [],
  savedPlans: []
}

export function createCareerGuidancePreview(scenario) {
  if (!import.meta.env.DEV || !scenarios.has(scenario)) return null
  return {
    workspaceId,
    service: createCareerGuidanceService({
      source: {
        isAuthorized: owner => owner === workspaceId,
        async history() {
          return scenario === 'empty' ? { status: 'empty', entries: [] } : { status: 'ready', entries: [assessment] }
        },
        async retrieve() {
          return { status: 'ready', profile: { sessionId: assessment.sessionId, versions } }
        }
      },
      isDeleted: async () => false,
      provider: {
        async retrieve() {
          const metadata = {
            schemaVersion: guidanceSchemaVersion,
            sourceAssessmentId: assessment.sessionId,
            analysisMethodologyVersion: versions.methodology
          }
          if (scenario === 'unavailable') return { ...metadata, status: 'unavailable' }
          return {
            ...metadata, status: 'ready', guidanceId: 'guidance-fixture-plan', createdAt: assessment.completedAt,
            sections: scenario === 'partial' ? { summary: complete.summary, goals: [], skills: complete.skills } : complete
          }
        }
      }
    })
  }
}
