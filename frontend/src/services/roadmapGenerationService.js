import {
  createRoadmapRequest
} from '../features/career-roadmap/models/roadmapRequest.js'

import {
  validateRoadmapResponse
} from '../features/career-roadmap/models/roadmapResponse.js'

export class RoadmapGenerationError extends Error {
  constructor(code, message, details = null) {
    super(message)
    this.name = 'RoadmapGenerationError'
    this.code = code
    this.details = details
  }
}

export async function generateRoadmap(
  type,
  form,
  {
    endpoint = import.meta.env?.VITE_ROADMAP_GENERATION_ENDPOINT,
    signal,
    timeoutMs = 120000,
    fetchImpl = globalThis.fetch
  } = {}
) {
  const request = createRoadmapRequest(type, form)

  if (!request.success) {
    throw new RoadmapGenerationError(
      'VALIDATION_ERROR',
      'Please review your roadmap setup.',
      request.errors
    )
  }

  if (!endpoint || typeof endpoint !== 'string') {
    throw new RoadmapGenerationError(
      'NOT_CONFIGURED',
      'The roadmap generation service is not connected yet.'
    )
  }

  if (signal?.aborted) {
    throw new RoadmapGenerationError(
      'CANCELLED',
      'Roadmap generation was cancelled.'
    )
  }

  const controller = new AbortController()
  let timedOut = false

  const handleAbort = () => controller.abort()

  signal?.addEventListener('abort', handleAbort, {
    once: true
  })

  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(request.data),
      signal: controller.signal
    })

    if (!response.ok) {
      throw new RoadmapGenerationError(
        'HTTP_ERROR',
        response.status === 429
          ? 'Too many requests. Please try again later.'
          : 'The roadmap service could not complete your request.',
        { status: response.status }
      )
    }

    let roadmap

    try {
      roadmap = await response.json()
    } catch (error) {
      if (controller.signal.aborted) throw error

      throw new RoadmapGenerationError(
        'INVALID_RESPONSE',
        'The roadmap service returned invalid data.'
      )
    }

    const errors = validateRoadmapResponse(roadmap)

    if (errors.length || roadmap.type !== type) {
      throw new RoadmapGenerationError(
        'INVALID_RESPONSE',
        'The generated roadmap does not match the expected format.',
        errors.length ? errors : ['Roadmap type mismatch.']
      )
    }

    return roadmap

  } catch (error) {
    if (timedOut) {
      throw new RoadmapGenerationError(
        'TIMEOUT',
        'Roadmap generation took too long. Please try again.'
      )
    }

    if (controller.signal.aborted) {
      throw new RoadmapGenerationError(
        'CANCELLED',
        'Roadmap generation was cancelled.'
      )
    }

    if (error instanceof RoadmapGenerationError) {
      throw error
    }

    throw new RoadmapGenerationError(
      'NETWORK_ERROR',
      'Unable to connect to the roadmap generation service.'
    )

  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', handleAbort)
  }
}
