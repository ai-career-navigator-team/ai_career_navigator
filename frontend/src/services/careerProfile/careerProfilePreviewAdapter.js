import { createPreviewAssessment } from '../assessment/assessmentPreviewAdapter'
import { CompletedAssessmentChangedError, createCompletedDeletionMarker, validateCompletedAssessment } from '../assessment/assessmentRepository'
import { createRetakePreview } from '../assessment/assessmentRetakePreviewAdapter'
import { createAssessmentResultsService } from '../assessment/assessmentResultsService'
import { createCareerProfileService } from './careerProfileService'

const workspaceId = 'isolated-career-profile-demo'
const interestExamples = {
  'interests-complete': {
    interests: ['Designing systems', 'Exploring how people use technology'],
    strengths: ['Structured problem-solving', 'Explaining complex ideas'],
    explanations: ['This synthetic example connects curiosity about technology with an interest in systems design.\n\nIt also illustrates a preference for structured tasks.',
      'The second example illustrates how an assessment might describe communication preferences.']
  },
  'interests-only': { interests: ['Exploring technology'] },
  'strengths-only': { strengths: ['Organizing information'] },
  'interests-explanations': { explanations: ['Synthetic explanation without separate item lists.'] },
  'interests-empty': { interests: [], strengths: [], explanations: [] },
  'interests-multilingual': {
    interests: ['تصميم أنظمة تراعي احتياجات المستخدمين.', '日本語の資料を整理し、考えを共有する。'],
    strengths: ['Síntese de informações complexas', 'SyntheticLongStrengthWithoutSpaces'.repeat(7)],
    explanations: ['هذا مثال توضيحي مبني على بيانات اصطناعية.\n\nهذه فقرة ثانية توضّح التفاف النص.']
  }
}

const workPreferencesExample = {
  environments: ['Quiet space for focused work', 'Flexible work arrangements'],
  values: ['Autonomy', 'Learning opportunities'],
  collaboration: ['Shared problem-solving', 'Regular feedback'],
  motivations: ['Solving practical problems', 'Seeing the impact of my work']
}

const completeInsights = {
  summary: 'This synthetic profile illustrates an interest in solving practical problems.\n\nIt also illustrates an interest in sharing what you learn with a team.',
  interpretations: ['You may enjoy turning broad ideas into concrete experiments.', 'You may prefer feedback while ideas are still taking shape.'],
  developmentSuggestions: ['Try documenting the outcome of a small work experiment.', 'Ask a colleague for feedback on how you explain your decisions.'],
  limitations: ['This example reflects responses from a single assessment.']
}

const insightExamples = {
  'insights-complete': completeInsights,
  'insights-summary': { summary: completeInsights.summary },
  'insights-interpretations': { interpretations: completeInsights.interpretations },
  'insights-development': { developmentSuggestions: completeInsights.developmentSuggestions },
  'insights-limitations': { limitations: completeInsights.limitations },
  'insights-partial': { summary: completeInsights.summary, interpretations: [], limitations: completeInsights.limitations },
  'insights-empty': { interpretations: [], developmentSuggestions: [], limitations: [] },
  'insights-multilingual': {
    summary: 'هذا مثال توضيحي متعدد اللغات.\n\n日本語の概要です。\nCompétences en développement.',
    interpretations: ['يمكنك استكشاف طرق جديدة للتعلّم.', 'SyntheticInsightWithoutSpaces'.repeat(12)]
  }
}

const comparisonCorrectionFixtures = {
  earlier: {
    scores: { realistic: 0.1, investigative: 4, artistic: 2.5, social: 3.4, enterprising: 1, conventional: 0 },
    lists: {
      interests: ['Cafe\u0301 research', 'Café research', '  تصميم الأنظمة  ', 'Prototyping', 'Data modeling'],
      strengths: ['Explaining complex ideas', 'Explaining complex ideas', 'Testing ideas systematically']
    }
  },
  later: {
    scores: { realistic: 0.3, investigative: 3.25, artistic: 2.5, enterprising: 5, conventional: 0.125 },
    lists: {
      interests: [' Café research ', 'تصميم الأنظمة', 'data modeling', 'Exploring how people use technology'],
      strengths: ['Explaining complex ideas', 'Structured problem-solving', 'Synthèse de problèmes complexes']
    }
  }
}

const scenarios = new Set([
  'complete', 'partial', 'empty', 'unavailable', 'missing-riasec', 'multilingual', 'single',
  'history', 'compatible', 'incompatible', 'gaps', 'comparison-complete', 'comparison-partial', 'comparison-revoked', 'draft', 'pending', 'invalid', 'unauthorized', 'failure',
  'comparison-corrections', 'comparison-list-states', 'comparison-invalid',
  'evolution-complete', 'evolution-gaps', 'evolution-incompatible', 'evolution-revoked',
  'results-integration', 'results-unavailable', 'results-deleted', 'results-revoked',
  'loading', 'processing', 'analysis-transport-failure', 'repeated-storage-failure', 'assessment-incompatible',
  'revoked-during-loading', 'stale-session', 'deleted-during-analysis', 'deletion-check-failure', 'history-recovery',
  'retake-no-draft', 'retake-draft', 'retake-generation-failure', 'retake-replacement-failure', 'retake-conflict',
  'retake-unavailable', 'retake-invalid-analysis', 'retake-deleted', 'retake-revoked',
  'personality-no-summary', 'personality-unavailable', 'personality-history',
  'riasec-complete', 'riasec-partial', 'riasec-unknown-scale', 'riasec-history',
  'interests-complete', 'interests-only', 'strengths-only', 'interests-explanations', 'interests-empty',
  'interests-unavailable', 'interests-history', 'interests-multilingual', 'interests-revoked',
  'preferences-complete', 'preferences-partial', 'preferences-unavailable', 'preferences-history',
  'insights-unavailable', 'insights-history', 'insights-revoked', 'delete-failure', 'delete-revoked', 'delete-uncertain', ...Object.keys(insightExamples)
])

export function createCareerProfilePreview(scenario, onRevoke) {
  if (!import.meta.env.DEV || !scenarios.has(scenario)) return null

  const resultsIntegration = scenario.startsWith('results-')
  const spacedDates = resultsIntegration || scenario.startsWith('evolution-') || scenario.startsWith('retake-') ||
    scenario === 'history-recovery'
  const records = ['empty', 'unauthorized', 'assessment-incompatible'].includes(scenario) ? [] : Array.from({
    length: spacedDates || scenario.startsWith('comparison-') || ['stale-session', 'deleted-during-analysis',
      'history', 'compatible', 'incompatible', 'gaps', 'personality-history',
      'riasec-history', 'interests-history', 'preferences-history', 'insights-history'].includes(scenario) ? 3 : 1
  }, (_, index) => {
    const completedAt = spacedDates
      ? ['2026-01-02T12:00:00Z', '2026-05-03T12:00:00Z', '2026-09-30T12:00:00Z'][index]
      : `2026-01-0${index + 2}T12:00:00Z`
    const session = createPreviewAssessment(`profile-fixture-${index + 1}`, completedAt)
    return validateCompletedAssessment({
      completionVersion: 1, status: 'completed', workspaceId, session, completedAt,
      answers: session.questions.map(q => [q.id, q.type === 'open_ended' ? 'Isolated profile fixture answer' : [q.options[0].id]])
    }, workspaceId, session.id)
  })
  const deleted = new Set()
  if (['results-deleted', 'retake-deleted'].includes(scenario)) deleted.add(records.shift().session.id)
  let revoked = false
  const isWorkspaceActive = owner => owner === workspaceId && scenario !== 'unauthorized' && !revoked
  async function getCompleted(owner, id, signal) {
    signal?.throwIfAborted()
    return isWorkspaceActive(owner) ? records.find(record => record.session.id === id) : undefined
  }
  const metadata = (sessionId, versions) => {
    const index = records.findIndex(record => record.session.id === sessionId)
    const unavailable = scenario === 'retake-unavailable' ||
      (['gaps', 'evolution-gaps', 'results-unavailable'].includes(scenario) && index === 1)
    const base = { sessionId, ...versions, schemaVersion: '1' }
    return unavailable ? { ...base, status: 'unavailable' } : {
      ...base, status: 'ready', resultId: `profile-analysis-${index}`,
      methodologyVersion: ((scenario === 'incompatible' && index === 0) || (scenario === 'evolution-incompatible' && index === 1)) ? 'profile-fixture-alternate' : 'profile-fixture-v1',
      createdAt: records[index].completedAt, completedAt: records[index].completedAt
    }
  }
  let failOnce = scenario === 'failure'
  const statusReads = new Map()
  let deletionReadCount = 0
  const statusSequence = {
    pending: ['pending', 'processing'],
    processing: ['processing'],
    unavailable: ['unavailable']
  }
  const results = createAssessmentResultsService({
    async getStatus(sessionId, versions, signal) {
      const details = metadata(sessionId, versions)
      const count = statusReads.get(sessionId) ?? 0
      statusReads.set(sessionId, count + 1)
      if (scenario === 'loading' || scenario === 'revoked-during-loading') {
        await new Promise(resolve => setTimeout(resolve, 1400))
        signal?.throwIfAborted()
        if (scenario === 'revoked-during-loading') {
          revoked = true
          onRevoke?.()
        }
      }
      if (scenario === 'analysis-transport-failure' && count === 0) throw new Error('Synthetic profile analysis transport failure')
      const status = statusSequence[scenario]?.[count]
      if (status === 'unavailable') return { sessionId, ...versions, schemaVersion: '1', status }
      return status ? { ...details, status } : details
    },
    async getResults(sessionId, versions, signal) {
      const index = records.findIndex(record => record.session.id === sessionId)
      const details = metadata(sessionId, versions)
      if (scenario === 'stale-session' && index === 0) await new Promise(resolve => setTimeout(resolve, 1400))
      if (scenario === 'stale-session') {
        const summary = index === 0 ? 'Synthetic profile from the delayed assessment.' : 'Synthetic profile from the selected assessment.'
        return { ...details, sections: { careerPersonality: { summary } } }
      }
      if (scenario === 'deleted-during-analysis') {
        await new Promise(resolve => setTimeout(resolve, 700))
        signal?.throwIfAborted()
        const current = records.findIndex(record => record.session.id === sessionId)
        if (current !== -1) records.splice(current, 1)
        deleted.add(sessionId)
      }
      const sections = {
        careerPersonality: {
          summary: scenario === 'multilingual'
            ? 'ملف مهني توضيحي. Synthetic multilingual example. 日本語のプロフィール。 '.repeat(8) + 'SyntheticProfileWithoutSpaces'.repeat(6)
            : 'Synthetic profile for someone who enjoys practical tasks.',
          characteristics: ['Explores practical ways to solve problems.', 'Pays attention to details.'],
          behavioralTendencies: scenario === 'multilingual'
            ? ['يميل إلى تنظيم المهام قبل البدء.', '手順を整理してから作業を始める。']
            : ['Tends to organize tasks before starting.'],
          explanations: ['This synthetic example connects a pattern of responses with a preference for structured work.']
        },
        interestsAndStrengths: { interests: ['Systems design'], strengths: ['Structured problem-solving'] },
        workPreferences: { environments: ['Collaborative teams'], collaboration: ['Shared problem-solving'] },
        aiInsights: { summary: 'Synthetic insight about preferences for practical work.' }
      }
      if (scenario === 'personality-no-summary') delete sections.careerPersonality.summary
      if (scenario === 'personality-unavailable') delete sections.careerPersonality
      if (scenario === 'personality-history' && index === 0) sections.careerPersonality = {
        summary: 'Synthetic historical profile focused on exploring new approaches.',
        explanations: ['This explanation belongs to the earlier assessment.']
      }
      if (scenario !== 'missing-riasec') sections.riasecProfile = {
        methodology: 'profile-fixture-axis',
        scores: { realistic: index, ...(scenario !== 'gaps' && { investigative: 4 }) }
      }
      if (scenario.startsWith('riasec-')) sections.riasecProfile = {
        methodology: scenario === 'riasec-unknown-scale' ? 'unrecognized-fixture-axis' : 'profile-fixture-axis',
        scores: scenario === 'riasec-partial' ? { realistic: 0, investigative: 4 } : {
          realistic: 0, investigative: 4, artistic: index === 0 ? 5 : 2,
          social: 3, enterprising: index === 0 ? 5 : 3, conventional: index === 0 ? 1 : 5
        },
        interpretation: index === 0
          ? 'Synthetic illustrative interpretation for the earlier score pattern.'
          : 'Synthetic illustrative interpretation for the later score pattern.'
      }
      if (Object.hasOwn(interestExamples, scenario)) sections.interestsAndStrengths = interestExamples[scenario]
      if (scenario === 'interests-unavailable') delete sections.interestsAndStrengths
      if (scenario === 'interests-history') sections.interestsAndStrengths = index === 0
        ? { interests: ['Earlier interest in prototyping'], strengths: ['Earlier strength in sketching'],
          explanations: ['Synthetic interpretation from the earlier assessment.'] }
        : interestExamples['interests-complete']
      if (scenario === 'interests-revoked') revoked = true
      if (scenario === 'preferences-complete' || scenario === 'preferences-history') {
        sections.workPreferences = scenario === 'preferences-history' && index === 0
          ? { environments: ['Hands-on studio work'] }
          : workPreferencesExample
      }
      if (scenario === 'preferences-partial') sections.workPreferences = {
        environments: ['مساحة هادئة للعمل المركّز', 'SyntheticLongPreferenceWithoutSpaces'.repeat(8)],
        values: []
      }
      if (scenario === 'preferences-unavailable') delete sections.workPreferences
      if (Object.hasOwn(insightExamples, scenario)) sections.aiInsights = insightExamples[scenario]
      if (scenario === 'insights-unavailable') delete sections.aiInsights
      if (scenario === 'insights-history') sections.aiInsights = index === 0
        ? { summary: 'This earlier synthetic profile illustrates an interest in hands-on prototyping.' }
        : completeInsights
      if (scenario === 'insights-revoked') {
        sections.aiInsights = completeInsights
        revoked = true
      }
      if (scenario.startsWith('comparison-') && index === 0) {
        sections.careerPersonality.summary = 'Synthetic earlier profile focused on independent experimentation.'
        sections.interestsAndStrengths = { interests: ['Building physical prototypes'], strengths: ['Testing ideas systematically'] }
        sections.workPreferences = { environments: ['Quiet spaces for focused work'], values: ['Autonomy'] }
        sections.aiInsights = { summary: 'Synthetic earlier insight about hands-on learning.' }
      } else if (scenario.startsWith('comparison-')) {
        sections.careerPersonality.summary = 'Synthetic later profile focused on sharing ideas with others.'
        sections.interestsAndStrengths = interestExamples['interests-complete']
        sections.workPreferences = workPreferencesExample
        sections.aiInsights = completeInsights
      }
      if (scenario === 'comparison-partial' && index === 0) {
        sections.interestsAndStrengths = { interests: ['تصميم أنظمة تراعي احتياجات المستخدمين.', 'SyntheticComparisonWithoutSpaces'.repeat(9)], strengths: [] }
        delete sections.aiInsights
      }
      if (scenario === 'comparison-corrections') {
        const { scores, lists } = index < 2 ? comparisonCorrectionFixtures.earlier : comparisonCorrectionFixtures.later
        sections.riasecProfile = { methodology: 'profile-fixture-axis', scores }
        sections.interestsAndStrengths = lists
      }
      if (scenario === 'comparison-list-states') {
        sections.interestsAndStrengths = [{ interests: [], strengths: [] }, { strengths: [] }, {}][index]
      }
      if (scenario === 'comparison-invalid' && index === 0) sections.interestsAndStrengths = { strengths: [42] }
      if (scenario === 'comparison-revoked') revoked = true
      if (spacedDates) {
        sections.riasecProfile = {
          methodology: 'profile-fixture-axis',
          scores: { realistic: index, investigative: 4 - index, artistic: 1 + index,
            social: 2, enterprising: 5 - index, conventional: 3 }
        }
        sections.interestsAndStrengths = index === 0 ? interestExamples['interests-multilingual'] : interestExamples['interests-complete']
        sections.workPreferences = index === 0 ? { environments: ['Quiet studio work'] } : workPreferencesExample
        sections.aiInsights = index === 0 ? { summary: 'Synthetic early evolution note about hands-on learning.' } : completeInsights
        if (scenario === 'evolution-revoked' && index === 0) revoked = true
      }
      if (resultsIntegration) {
        sections.careerPersonality.summary = `Synthetic profile from assessment completed ${records[index].completedAt.slice(0, 10)}.`
        sections.careerRecommendations = [{ careerId: 'synthetic-ux-researcher', title: 'UX Researcher',
          shortDescription: 'Investigate how people use products and services.', explanations: ['This is an illustrative recommendation.'] }]
        if (scenario === 'results-revoked') revoked = true
      }
      if (['invalid', 'retake-invalid-analysis'].includes(scenario)) sections.aiInsights = { summary: 42 }
      return { ...details, sections: scenario === 'partial'
        ? { careerPersonality: { summary: sections.careerPersonality.summary } }
        : sections }
    }
  }, {
    readCompleted: getCompleted,
    isWorkspaceActive, demonstration: true,
    async isDeleted(owner, id, signal) {
      signal?.throwIfAborted()
      if ((scenario === 'deletion-check-failure' && deletionReadCount++ === 1) ||
          (scenario === 'history-recovery' && deletionReadCount++ === 0)) {
        throw new Error('Synthetic completion verification failure')
      }
      return isWorkspaceActive(owner) && deleted.has(id)
    }
  })
  const service = createCareerProfileService({
    results, isWorkspaceActive,
    async listCompleted() {
      if (failOnce || scenario === 'repeated-storage-failure') {
        failOnce = false
        throw new Error('Synthetic history read failure')
      }
      return { assessments: records.map(({ session, completedAt, progress }) => ({
        sessionId: session.id, completedAt, ...progress, schemaVersion: session.schemaVersion,
        frameworkVersion: session.frameworkVersion, questionSetVersion: session.questionSetVersion
      })), incompatibleCount: scenario === 'assessment-incompatible' ? 1 : 0 }
    },
    resolveScale: (version, methodology) => ['profile-fixture-v1', 'profile-fixture-alternate'].includes(version) &&
      methodology === 'profile-fixture-axis' ? { unit: 'synthetic points', min: 0, max: 5, dominance: 'highest-score' } : undefined
  })

  const retake = createRetakePreview({
    workspaceId, getCompleted, isAuthorized: isWorkspaceActive, scenario,
    hasDraft: ['draft', 'retake-draft', 'retake-generation-failure', 'retake-replacement-failure', 'retake-conflict', 'retake-revoked'].includes(scenario),
    revoke() {
      revoked = true
      onRevoke?.()
    }
  })
  let acknowledgementLost = false
  const deletionRepository = {
    async wasCompletedDeleted(owner, id, signal) {
      signal?.throwIfAborted()
      if (!isWorkspaceActive(owner) || acknowledgementLost) {
        acknowledgementLost = false
        throw new Error('Synthetic deletion status is unavailable')
      }
      return deleted.has(id)
    },
    async deleteCompleted(owner, id, expected, signal) {
      signal?.throwIfAborted()
      if (scenario === 'delete-revoked') revoked = true
      if (!isWorkspaceActive(owner) || scenario === 'delete-failure') throw new Error('Synthetic deletion failed')
      if (deleted.has(id)) return
      const index = records.findIndex(record => record.session.id === id)
      if (index === -1) throw new CompletedAssessmentChangedError()
      createCompletedDeletionMarker(owner, id, records[index], expected)
      records.splice(index, 1)
      deleted.add(id)
      if (scenario === 'delete-uncertain') {
        acknowledgementLost = true
        throw new Error('Synthetic acknowledgement lost')
      }
    }
  }
  return { workspaceId, service, resultsService: results, ...retake, deletionRepository, demonstration: true }
}
