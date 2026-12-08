import { buildAnalysisRequest } from './request.js'
import { createProviderFailure, validateProviderCapabilities } from './provider.js'
import { ANALYSIS_ERROR as E } from './models.js'
import { validateAnalysisResponse } from './response.js'

// Proposed transport contract. No default network client or credentials.
export function createApiAnalysisProvider({ transport, capabilities, enabled = false }) {
  if (!validateProviderCapabilities(capabilities)) throw new TypeError('Invalid capabilities')
  const caps = structuredClone(capabilities)
  const id = 'opportunity-api-v1'
  const active = enabled === true && typeof transport === 'function' && caps.analysis
  return Object.freeze({
    id,
    getCapabilities: () => ({ ...structuredClone(caps), analysis: active, personalization: false, urlExtraction: false }),
    async checkAvailability() { return { available: active } },
    async analyze(request, { signal } = {}) {
      const fail = code => createProviderFailure(code, 'Analysis could not be completed.', true)
      if (!active) return fail(E.PROVIDER_UNAVAILABLE)
      if (signal?.aborted) return fail(E.CANCELLED)
      try {
        if (request?.personalization?.availabilityVerified !== false || !Array.isArray(request.personalization.availableSources) || request.personalization.availableSources.length !== 0) return fail(E.INVALID_CONFIGURATION)
        const original = structuredClone(request)
        const response = await transport({ operation: 'analyze', request: structuredClone(original), signal })
        if (signal?.aborted) return fail(E.CANCELLED)
        if (response?.ok === false) return fail(Object.values(E).includes(response.error?.code) ? response.error.code : E.UNEXPECTED)
        return validateAnalysisResponse(response, original, { id }, caps)
      } catch { return fail(signal?.aborted ? E.CANCELLED : E.UNEXPECTED) }
    }
  })
}

// Build once and retain the exact request for results/history validation.
export function prepareApiRequest(draft, options) {
  return buildAnalysisRequest(draft, options)
}
