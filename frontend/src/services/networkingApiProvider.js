import { generateNetworkingMessage } from './networkingMessages.js'

const fields = ['type', 'sender', 'recipient', 'organization', 'context', 'language', 'tone', 'length']
const failure = code => ({ ok: false, message: null, error: { code } })

// Optional injected transport; no network access or credentials by default.
export function createNetworkingApiProvider({ transport, enabled = false } = {}) {
  const active = enabled === true && typeof transport === 'function'
  return Object.freeze({
    id: 'networking-api-v1',
    async checkAvailability() { return { available: active } },
    async generate(input, { signal } = {}) {
      if (!active) return failure('provider_unavailable')
      if (signal?.aborted) return failure('cancelled')
      try {
        if (!input || typeof input !== 'object' || Array.isArray(input)) return failure('invalid_request')
        const request = Object.fromEntries(fields.map(key => [key, input[key] ?? '']))
        if (generateNetworkingMessage(request).error) return failure('invalid_request')
        const response = await transport({ operation: 'generateNetworkingMessage', request: { schemaVersion: 1, ...request }, signal })
        if (signal?.aborted) return failure('cancelled')
        if (response?.ok !== true || response.schemaVersion !== 1 || response.error !== null || typeof response.message !== 'string' || !response.message.trim() || response.message.length > 5000 || /[\u0000-\u0008\u000b-\u001f\u007f]/u.test(response.message)) return failure('invalid_response')
        return { ok: true, message: response.message, error: null }
      } catch { return failure(signal?.aborted ? 'cancelled' : 'request_failed') }
    }
  })
}
