import { buildRiskReview } from '../../../src/services/opportunity-analyzer/riskReview.js'
import { buildActionPlan } from '../../../src/services/opportunity-analyzer/actionPlan.js'
import { buildRecommendations } from '../../../src/services/opportunity-analyzer/recommendations.js'
import {
  ANALYSIS_ERROR,
  ANALYSIS_STATUS,
  ANALYSIS_RESULT_VERSION,
  SECTION_STATUS
} from '../../../src/services/opportunity-analyzer/models.js'

import {
  ANALYSIS_SECTION_REGISTRY,
  createSectionStates
} from '../../../src/services/opportunity-analyzer/sections.js'

import { createTestSectionData } from './testSectionData.js'

import {
  createProviderFailure
} from '../../../src/services/opportunity-analyzer/provider.js'

export function createTestAnalysisProvider({
  scenario = 'success',
  available = true,
  supportedSections = Object.keys(ANALYSIS_SECTION_REGISTRY),
  wait = async () => {},
  now = () => new Date().toISOString()
} = {}) {
  let calls = 0

  return {
    id: 'test-only-provider',

    getCallCount() {
      return calls
    },

    getCapabilities() {
      return {
        analysis: true,
        urlExtraction: false,
        personalization: false,
        cancellation: true,
        partialResults: true,
        supportedSections: [...supportedSections]
      }
    },

    async checkAvailability() {
      return {
        available,
        reason: available ? null : 'Test provider unavailable.'
      }
    },

    async analyze(request, { signal } = {}) {
      calls += 1

      if (signal?.aborted) {
        return createProviderFailure(
          ANALYSIS_ERROR.CANCELLED,
          'Test request cancelled.',
          true
        )
      }

      if (!available) {
        return createProviderFailure(
          ANALYSIS_ERROR.PROVIDER_UNAVAILABLE,
          'Test provider unavailable.'
        )
      }

      await wait(signal)

      if (signal?.aborted) {
        return createProviderFailure(
          ANALYSIS_ERROR.CANCELLED,
          'Test request cancelled.',
          true
        )
      }

      if (scenario === 'failure') {
        return createProviderFailure(
          ANALYSIS_ERROR.UNEXPECTED,
          'Synthetic test failure.',
          true
        )
      }

      if (scenario === 'malformed') {
        return {
          ok: true,
          result: {
            invalid: true
          }
        }
      }

      const sections = createSectionStates(
        request.requestedSections
      )

      request.requestedSections.forEach((id, index) => {
        const section = sections[id]

        if (!supportedSections.includes(id)) {
          section.status = SECTION_STATUS.UNAVAILABLE
          section.limitations.push(
            'Unsupported synthetic test section.'
          )
          return
        }

        if (scenario === 'partial' && index > 0) {
          section.status = SECTION_STATUS.FAILED
          section.limitations.push(
            'Synthetic section failure.'
          )
          return
        }

        if (['compatibility', 'skillGaps', 'eligibility'].includes(id)) {
          section.status = SECTION_STATUS.INSUFFICIENT_INFORMATION
          section.limitations.push('No authorized profile evidence in this fixture.')
          return
        }
        section.status = SECTION_STATUS.AVAILABLE

        section.data = createTestSectionData(id, request.category)
      })

      if (sections.recommendations.status === SECTION_STATUS.AVAILABLE) {
        const requirements = sections.requirements
        sections.recommendations.data = buildRecommendations(
          [SECTION_STATUS.AVAILABLE, SECTION_STATUS.PARTIAL].includes(requirements.status) ? requirements.data.items : []
        )
      }

      if (sections.actionPlan.status === SECTION_STATUS.AVAILABLE) {
        const requirements = sections.requirements
        const recommendations = sections.recommendations
        sections.actionPlan.data = buildActionPlan(
          [SECTION_STATUS.AVAILABLE, SECTION_STATUS.PARTIAL].includes(requirements.status) ? requirements.data.items : [],
          [SECTION_STATUS.AVAILABLE, SECTION_STATUS.PARTIAL].includes(recommendations.status) ? recommendations.data : null
        )
      }

      if (sections.risk.status === SECTION_STATUS.AVAILABLE) {
        const review = buildRiskReview(request.source.originalDescription)
        sections.risk.data = review.data
        sections.risk.evidence = review.evidence
      }

      const partial = request.requestedSections.some(
        id => sections[id].status !== SECTION_STATUS.AVAILABLE
      )

      return {
        ok: true,

        result: {
          schemaVersion: ANALYSIS_RESULT_VERSION,
          requestId: request.requestId,
          analysisId: `test-${request.requestId}`,
          providerId: 'test-only-provider',

          status: partial
            ? ANALYSIS_STATUS.PARTIAL
            : ANALYSIS_STATUS.COMPLETED,

          outputLanguage: request.outputLanguage,
          category: request.category,
          requestedSections: [...request.requestedSections],
          sections,

          evidence: [],
          missingInformation: [],
          warnings: [],
          limitations: ['Synthetic test fixture only.'],

          createdAt: request.createdAt,
          completedAt: now()
        },

        error: null
      }
    }
  }
}
