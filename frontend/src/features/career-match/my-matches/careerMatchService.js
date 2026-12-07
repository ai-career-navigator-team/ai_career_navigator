import {
  createCareerMatchRequest,
  CareerMatchApiError
} from './careerMatchApiContract.js'

import {
  normalizeCareerMatchResponse
} from './careerMatchDataModel.js'

import {
  createCareerMatchMockProvider
} from './careerMatchMockProvider.js'

export function createCareerMatchService(provider) {
  if (
    !provider ||
    !['mock', 'remote'].includes(provider.mode) ||
    typeof provider.execute !== 'function'
  ) {
    throw new CareerMatchApiError('INVALID_REQUEST')
  }

  const mode = provider.mode

  async function execute(operation, { profile } = {}) {
    const request = createCareerMatchRequest(operation)

    try {
      const response = mode === 'mock'
        ? await provider.execute(request, {
            profileComplete: Boolean(
              profile?.currentStatus && profile?.careerGoal
            )
          })
        : await provider.execute(request)

      const result = normalizeCareerMatchResponse(response)

      const expectedSource = mode === 'mock'
        ? 'demonstration'
        : 'connected'

      if (result.source !== expectedSource) {
        throw new CareerMatchApiError('INVALID_RESPONSE')
      }

      return result
    } catch (error) {
      if (error instanceof CareerMatchApiError) {
        throw new CareerMatchApiError(error.code)
      }

      throw new CareerMatchApiError('UNKNOWN')
    }
  }

  return {
    listMatches(options) {
      return execute('list', options)
    },

    recalculateMatches(options) {
      return execute('recalculate', options)
    }
  }
}

export const careerMatchService = createCareerMatchService(
  createCareerMatchMockProvider()
)
