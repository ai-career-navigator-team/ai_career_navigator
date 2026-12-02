import test from 'node:test'
import assert from 'node:assert/strict'

import {
  generateRoadmap
} from '../../../services/roadmapGenerationService.js'

const type = 'career-path'

const form = {
  targetCareer: 'AI Engineer',
  timeline: '6 months',
  studyHours: '8',
  preferences: ['Video courses']
}

const endpoint = '/test/roadmap-generation'

function fixture() {
  return {
    schemaVersion: 1,
    id: 'roadmap-1',
    type,
    title: 'AI Engineer Roadmap',
    description: 'Automated test fixture',
    duration: '6 months',
    phases: [{
      id: 'phase-1',
      title: 'Foundations',
      description: 'Learn essential concepts',
      milestones: [{
        id: 'milestone-1',
        title: 'Python fundamentals',
        tasks: [{
          id: 'task-1',
          title: 'Learn Python',
          description: 'Complete Python exercises',
          estimatedHours: 10,
          status: 'not-started',
          resources: []
        }]
      }]
    }]
  }
}

test('Generate roadmap successfully', async () => {
  const roadmap = await generateRoadmap(type, form, {
    endpoint,
    fetchImpl: async (url, options) => {
      assert.equal(url, endpoint)
      assert.equal(options.method, 'POST')

      const body = JSON.parse(options.body)

      assert.equal(body.type, type)
      assert.equal(body.setup.studyHours, 8)

      return {
        ok: true,
        json: async () => fixture()
      }
    }
  })

  assert.equal(roadmap.title, 'AI Engineer Roadmap')
})

test('Reject invalid request before network call', async () => {
  let called = false

  await assert.rejects(
    generateRoadmap(type, {}, {
      endpoint,
      fetchImpl: async () => {
        called = true
      }
    }),
    { code: 'VALIDATION_ERROR' }
  )

  assert.equal(called, false)
})

test('Reject missing endpoint', async () => {
  await assert.rejects(
    generateRoadmap(type, form, { endpoint: '' }),
    { code: 'NOT_CONFIGURED' }
  )
})

test('Handle server error', async () => {
  await assert.rejects(
    generateRoadmap(type, form, {
      endpoint,
      fetchImpl: async () => ({
        ok: false,
        status: 500
      })
    }),
    { code: 'HTTP_ERROR' }
  )
})

test('Handle rate limit', async () => {
  await assert.rejects(
    generateRoadmap(type, form, {
      endpoint,
      fetchImpl: async () => ({
        ok: false,
        status: 429
      })
    }),
    {
      code: 'HTTP_ERROR',
      message: 'Too many requests. Please try again later.'
    }
  )
})

test('Handle network failure', async () => {
  await assert.rejects(
    generateRoadmap(type, form, {
      endpoint,
      fetchImpl: async () => {
        throw new TypeError('Network failure')
      }
    }),
    { code: 'NETWORK_ERROR' }
  )
})

test('Reject malformed JSON', async () => {
  await assert.rejects(
    generateRoadmap(type, form, {
      endpoint,
      fetchImpl: async () => ({
        ok: true,
        json: async () => {
          throw new SyntaxError('Invalid JSON')
        }
      })
    }),
    { code: 'INVALID_RESPONSE' }
  )
})

test('Reject invalid roadmap structure', async () => {
  await assert.rejects(
    generateRoadmap(type, form, {
      endpoint,
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({})
      })
    }),
    { code: 'INVALID_RESPONSE' }
  )
})

test('Reject mismatched roadmap type', async () => {
  const roadmap = fixture()
  roadmap.type = 'custom-roadmap'

  await assert.rejects(
    generateRoadmap(type, form, {
      endpoint,
      fetchImpl: async () => ({
        ok: true,
        json: async () => roadmap
      })
    }),
    { code: 'INVALID_RESPONSE' }
  )
})

function pendingFetch(url, { signal }) {
  return new Promise((resolve, reject) => {
    const abort = () => {
      reject(new DOMException('Cancelled', 'AbortError'))
    }

    if (signal.aborted) {
      abort()
      return
    }

    signal.addEventListener('abort', abort, { once: true })
  })
}

test('Handle request timeout', async () => {
  await assert.rejects(
    generateRoadmap(type, form, {
      endpoint,
      timeoutMs: 20,
      fetchImpl: pendingFetch
    }),
    { code: 'TIMEOUT' }
  )
})

test('Handle cancellation before request', async () => {
  const controller = new AbortController()
  controller.abort()

  await assert.rejects(
    generateRoadmap(type, form, {
      endpoint,
      signal: controller.signal
    }),
    { code: 'CANCELLED' }
  )
})

test('Handle cancellation during request', async () => {
  const controller = new AbortController()

  const request = generateRoadmap(type, form, {
    endpoint,
    signal: controller.signal,
    fetchImpl: pendingFetch
  })

  controller.abort()

  await assert.rejects(request, {
    code: 'CANCELLED'
  })
})
