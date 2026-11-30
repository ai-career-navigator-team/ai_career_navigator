import { createPreviewAssessment } from './assessmentPreviewAdapter'
import { AssessmentDraftChangedError, IncompatibleAssessmentCompletionError, validateCompletedAssessment } from './assessmentRepository'
import { resultsSchemaVersion } from './assessmentResultsData'
import { createAssessmentResultsService } from './assessmentResultsService'

const workspaceId = 'isolated-results-demo'
export const resultsPreviewScenarios = Object.freeze([
  'complete', 'partial', 'missing-profile', 'missing-insight', 'empty-recommendations',
  'no-match-percentages', 'no-likert-answers', 'mixed-types', 'long-content', 'career-integration',
  'single-recommendation', 'many-recommendations',
  'loading', 'pending', 'processing', 'unavailable', 'network-retry', 'repeated-failure', 'analysis-failed',
  'missing-assessment', 'incompatible-version', 'invalid-analysis', 'storage-failure',
  'unauthorized', 'revoked-during-loading', 'stale-session'
])

export function createResultsPreview(scenario) {
  if (!import.meta.env.DEV || !resultsPreviewScenarios.includes(scenario)) return null

  const sessionId = `results-demo-${scenario}`
  const createdAt = '2026-01-01T12:00:00Z'
  const completedAt = '2026-01-01T12:20:00Z'
  const session = createPreviewAssessment(sessionId, createdAt)
  const answers = []
  let likertIndex = 0

  for (const question of session.questions) {
    if (question.type === 'likert-5') {
      if (scenario === 'no-likert-answers') {
        question.required = false
        continue
      }
      const optionIndex = scenario === 'mixed-types' ? 3 : likertIndex++ % 5
      answers.push([question.id, [question.options[optionIndex].id]])
    } else {
      const answer = question.type === 'open_ended'
        ? 'Synthetic written response for the isolated Results demonstration.'
        : [question.options[0].id]
      answers.push([question.id, answer])
    }
  }

  const snapshot = { completionVersion: 1, status: 'completed', session, answers, workspaceId, completedAt }
  const metadata = {
    sessionId, schemaVersion: resultsSchemaVersion, frameworkVersion: session.frameworkVersion,
    questionSetVersion: session.questionSetVersion, status: 'ready', resultId: `analysis-${sessionId}`,
    methodologyVersion: 'results-demo-v1', createdAt, completedAt
  }
  const long = scenario === 'long-content'
  const sections = {
    ...(scenario !== 'missing-profile' && {
      careerPersonality: { summary: long
        ? 'ملف مهني تجريبي · 日本語のプロフィール。 ' +
          'Synthetic professional profile. '.repeat(12) + 'DemonstrationProfileWithoutSpaces'.repeat(4)
        : 'Demonstration profile for a person who enjoys practical tasks and collaborative problem-solving.' }
    }),
    ...(!['partial', 'missing-insight'].includes(scenario) && {
      aiInsights: {
        summary: long
          ? 'يصف هذا المثال التجريبي تفضيل العمل المنظّم.\nこの例は、計画的な仕事への関心を示しています。\n' +
            'This synthetic insight describes a preference for structured, practical work. '.repeat(8).trim()
          : 'Demonstration insight about a preference for structured, practical work.'
      }
    }),
    ...(scenario !== 'partial' && {
      careerRecommendations: scenario === 'empty-recommendations' ? [] : [{
        careerId: 'demo-career-analyst',
        title: long ? 'Demonstration systems and service improvement analyst' : 'Systems Analyst',
        shortDescription: long ? 'Synthetic career description for layout testing. '.repeat(12).trim()
          : 'Reviews how teams use systems and proposes improvements.',
        explanations: long
          ? ['Synthetic rationale for a preference for structured analysis. '.repeat(14).trim(), 'التعاون مع الفرق يساعد في فهم احتياجاتها.']
          : ['The synthetic profile shows an interest in structured problem-solving.', 'This example connects collaboration preferences to working with several teams.'],
        relevantSkills: long
          ? ['CrossFunctionalSystemsAccessibilityAndServiceImprovementAnalysis', 'تحليل العمليات', 'プロセスの可視化']
          : ['Process analysis', 'Requirements gathering'],
        developmentAreas: ['Technical documentation'],
        compatibility: scenario === 'no-match-percentages'
          ? { value: 0.86, interpretation: 'Synthetic score without a percentage unit.' }
          : { value: 96, unit: 'percent', interpretation: 'Synthetic demonstration score.' }
      }, {
        careerId: 'demo-career-product-specialist',
        title: 'Product Specialist',
        shortDescription: 'Helps teams understand product needs and improve how customers use a product.'
      }, ...(['complete', 'long-content'].includes(scenario) ? [{
        careerId: 'demo-career-researcher',
        title: 'باحث تجربة المستخدم · ユーザーリサーチャー',
        shortDescription: 'يدرس احتياجات المستخدمين من خلال المقابلات والملاحظة.',
        explanations: ['يفضّل الملف التجريبي العمل التعاوني مع المستخدمين.'],
        relevantSkills: ['ユーザーインタビュー'],
        developmentAreas: [],
        compatibility: { value: 100, unit: 'percent', scale: { min: 0, max: 100 }, interpretation: 'Synthetic upper boundary.' }
      }] : []), ...(long ? [{
        careerId: 'demo-career-coordinator',
        title: 'InternationalAccessibilityAndServiceDesignResearchCoordinator',
        compatibility: { value: 0, unit: 'percent', interpretation: 'Synthetic lower boundary.' }
      }] : [])]
    })
  }

  if (scenario === 'single-recommendation') {
    sections.careerRecommendations.length = 1
  }
  if (scenario === 'many-recommendations') {
    sections.careerRecommendations.push(...Array.from({ length: 10 }, (_, index) => ({
      careerId: `demo-layout-career-${index}`,
      title: `Synthetic recommendation ${index + 3}`
    })))
  }

  // The simulation uses an independent catalog. No ID here is a production mapping.
  const catalog = new Map([
    ['simulation-design-a', 'Synthetic record A · research'],
    ['simulation-design-b', 'Synthetic record B · accessibility']
  ])
  const simulatedIds = new Map([
    ['demo-explore-a', 'simulation-design-a'],
    ['demo-explore-b', 'simulation-design-b'],
    ['demo-explore-no-record', 'simulation-missing']
  ])
  const careerPreview = scenario === 'career-integration' ? {
    resolve(careerId) {
      if (careerId === 'demo-explore-no-route') return { status: 'route-unavailable' }
      const sharedId = simulatedIds.get(careerId)
      if (!sharedId) return { status: 'missing-id' }
      if (!catalog.has(sharedId)) return { status: 'record-not-found' }
      return { status: 'available', careerId: sharedId }
    },
    getRecord(careerId) {
      return catalog.get(careerId)
    }
  } : undefined
  if (careerPreview) {
    sections.careerRecommendations = [
      { careerId: 'demo-explore-a', title: 'Design Specialist', shortDescription: 'Synthetic recommendation A for research.' },
      { careerId: 'demo-explore-b', title: 'Design Specialist', shortDescription: 'Synthetic recommendation B for accessibility.' },
      { careerId: 'demo-explore-no-id', title: 'Synthetic example without a shared identifier' },
      { careerId: 'demo-explore-no-route', title: 'Synthetic example without a destination route' },
      { careerId: 'demo-explore-no-record', title: 'Synthetic example without a catalog record' }
    ]
  }

  let active = scenario !== 'unauthorized'
  let statusReads = 0
  const transitions = {
    pending: ['pending', 'processing'],
    processing: ['processing'],
    unavailable: ['unavailable']
  }

  const service = createAssessmentResultsService({
    async getStatus() {
      const index = statusReads++
      if (scenario === 'repeated-failure' || (scenario === 'network-retry' && index === 0)) {
        throw new Error('Synthetic Results service failure.')
      }
      if (scenario === 'loading' || scenario === 'revoked-during-loading') {
        await new Promise(resolve => setTimeout(resolve, 1100))
        if (scenario === 'revoked-during-loading') active = false
      }
      if (scenario === 'analysis-failed') return { ...metadata, status: 'failed', retryable: false }
      const status = transitions[scenario]?.[index]
      if (status === 'unavailable') {
        const { schemaVersion, frameworkVersion, questionSetVersion } = metadata
        return { sessionId, schemaVersion, frameworkVersion, questionSetVersion, status }
      }
      return status ? { ...metadata, status } : metadata
    },
    async getResults() {
      if (scenario === 'stale-session') await new Promise(resolve => setTimeout(resolve, 1600))
      return { ...metadata, sections: scenario === 'invalid-analysis' ? { aiInsights: { summary: 42 } } : sections }
    }
  }, {
    async readCompleted(owner, id) {
      if (owner !== workspaceId || id !== sessionId || scenario === 'missing-assessment') return undefined
      if (scenario === 'storage-failure') throw new Error('Synthetic Results storage failure.')
      if (scenario === 'incompatible-version') throw new IncompatibleAssessmentCompletionError()
      return validateCompletedAssessment(snapshot, owner, id)
    },
    isWorkspaceActive: owner => owner === workspaceId && active,
    demonstration: true
  })

  function makeDraft(draftSession) {
    return {
      draftVersion: 1, workspaceId, status: 'in_progress', session: draftSession,
      questionIndex: 0, currentQuestionId: draftSession.questions[0].id,
      updatedAt: draftSession.createdAt, answers: []
    }
  }

  let draft = ['partial', 'invalid-analysis'].includes(scenario)
    ? makeDraft(createPreviewAssessment('isolated-retake-draft', createdAt))
    : undefined
  const retakeRepository = {
    async getLatest(owner) {
      if (owner !== workspaceId) throw new Error('Preview workspace is unavailable.')
      return draft
    },
    async startRetake(owner, source, next, expectedDraft, signal) {
      signal.throwIfAborted()
      if (owner !== workspaceId || source !== sessionId) throw new Error('Preview Results are unavailable.')
      if (draft !== expectedDraft) throw new AssessmentDraftChangedError()
      draft = makeDraft(next)
    }
  }

  return { service, sessionId, workspaceId, retakeRepository, careerPreview }
}
