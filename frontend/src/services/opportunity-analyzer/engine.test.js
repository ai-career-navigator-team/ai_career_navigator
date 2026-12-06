import test from 'node:test'
import assert from 'node:assert/strict'

import {
  ANALYSIS_STATUS as S,
  ANALYSIS_ERROR as E
} from './models.js'

import {
  createAnalyzerDraft
} from '../opportunityAnalyzerConfiguration.js'

import {
  createAnalysisEngine
} from './engine.js'

import {
  createTestAnalysisProvider
} from '../../../tests/fixtures/opportunity-analyzer/testProvider.js'

function validDraft() {
  return {
    ...createAnalyzerDraft(),
    description:
      'We are looking for an AI intern with Python and machine learning experience.'
  }
}

function deferred() {
  let resolve

  const promise = new Promise(done => {
    resolve = done
  })

  return { promise, resolve }
}

function delayedProvider() {
  const entered = deferred()
  const release = deferred()
  const finished = deferred()

  const base = createTestAnalysisProvider({
    wait: async () => {
      entered.resolve()
      await release.promise
    }
  })

  const provider = {
    ...base,
    async analyze(...args) {
      try {
        return await base.analyze(...args)
      } finally {
        finished.resolve()
      }
    }
  }

  return { provider, entered, release, finished }
}

test('engine starts idle', () => {
  const engine = createAnalysisEngine()

  assert.equal(engine.getState().status, S.IDLE)

  engine.dispose()
})

test('default engine reports provider unavailable', async () => {
  const engine = createAnalysisEngine()

  const result = await engine.start(validDraft())

  assert.equal(result.accepted, true)
  assert.equal(result.state.status, S.UNAVAILABLE)
  assert.equal(result.state.result, null)
  assert.equal(
    result.state.error.code,
    E.PROVIDER_UNAVAILABLE
  )

  engine.dispose()
})

test('invalid configuration prevents provider execution', async () => {
  const provider = createTestAnalysisProvider()
  const engine = createAnalysisEngine({ provider })

  const result = await engine.start(createAnalyzerDraft())

  assert.equal(result.state.status, S.FAILED)
  assert.equal(
    result.state.error.code,
    E.INVALID_CONFIGURATION
  )

  assert.equal(provider.getCallCount(), 0)

  engine.dispose()
})

test('successful test analysis reaches completed state', async () => {
  const engine = createAnalysisEngine({
    provider: createTestAnalysisProvider()
  })

  const result = await engine.start(validDraft())

  assert.equal(result.state.status, S.COMPLETED)
  assert.ok(result.state.result)
  assert.equal(result.state.error, null)

  engine.dispose()
})

test('partial results reach partial state', async () => {
  const engine = createAnalysisEngine({
    provider: createTestAnalysisProvider({
      scenario: 'partial'
    })
  })

  const result = await engine.start(validDraft())

  assert.equal(result.state.status, S.PARTIAL)
  assert.ok(result.state.result)

  engine.dispose()
})

test('provider failure reaches failed state', async () => {
  const engine = createAnalysisEngine({
    provider: createTestAnalysisProvider({
      scenario: 'failure'
    })
  })

  const result = await engine.start(validDraft())

  assert.equal(result.state.status, S.FAILED)
  assert.equal(result.state.result, null)

  engine.dispose()
})

test('malformed provider envelope is rejected', async () => {
  const engine = createAnalysisEngine({
    provider: createTestAnalysisProvider({
      scenario: 'malformed'
    })
  })

  const result = await engine.start(validDraft())

  assert.equal(result.state.status, S.FAILED)
  assert.equal(result.state.error.code, E.INVALID_RESPONSE)

  engine.dispose()
})

test('unavailable provider is never executed', async () => {
  const provider = createTestAnalysisProvider({
    available: false
  })

  const engine = createAnalysisEngine({ provider })

  const result = await engine.start(validDraft())

  assert.equal(result.state.status, S.UNAVAILABLE)
  assert.equal(provider.getCallCount(), 0)

  engine.dispose()
})

test('publishes lifecycle changes in order', async () => {
  const engine = createAnalysisEngine({
    provider: createTestAnalysisProvider()
  })

  const statuses = []

  engine.subscribe(state => statuses.push(state.status))

  await engine.start(validDraft())

  assert.deepEqual(statuses, [
    S.VALIDATING,
    S.READY,
    S.ANALYZING,
    S.COMPLETED
  ])

  engine.dispose()
})

test('prevents duplicate concurrent submissions', async () => {
  const delayed = delayedProvider()

  const engine = createAnalysisEngine({
    provider: delayed.provider
  })

  const first = engine.start(validDraft())

  await delayed.entered.promise

  const second = await engine.start(validDraft())

  assert.equal(second.accepted, false)
  assert.equal(second.reason, 'busy')
  assert.equal(delayed.provider.getCallCount(), 1)

  delayed.release.resolve()

  await first

  engine.dispose()
})

test('cancellation settles without waiting for provider', async () => {
  const delayed = delayedProvider()

  const engine = createAnalysisEngine({
    provider: delayed.provider
  })

  const pending = engine.start(validDraft())

  await delayed.entered.promise

  assert.equal(engine.cancel(), true)

  const result = await pending

  assert.equal(result.state.status, S.CANCELLED)
  assert.equal(result.state.error.code, E.CANCELLED)

  delayed.release.resolve()

  await delayed.finished.promise

  assert.equal(engine.getState().status, S.CANCELLED)

  engine.dispose()
})

test('late provider response cannot overwrite a newer analysis', async () => {
  const delayed = delayedProvider()
  const immediate = createTestAnalysisProvider()

  let calls = 0

  const provider = {
    ...immediate,
    analyze(request, options) {
      calls += 1

      return calls === 1
        ? delayed.provider.analyze(request, options)
        : immediate.analyze(request, options)
    }
  }

  const engine = createAnalysisEngine({ provider })

  const first = engine.start(validDraft())

  await delayed.entered.promise

  engine.cancel()

  await first

  const second = await engine.start(validDraft())

  assert.equal(second.state.status, S.COMPLETED)

  const secondId = second.state.requestId

  delayed.release.resolve()

  await delayed.finished.promise

  await new Promise(resolve => setImmediate(resolve))

  assert.equal(engine.getState().requestId, secondId)
  assert.equal(engine.getState().status, S.COMPLETED)

  engine.dispose()
})

test('controlled timeout fails and cancels pending analysis', async () => {
  const delayed = delayedProvider()

  let triggerTimeout
  let timerCleared = false

  const engine = createAnalysisEngine({
    provider: delayed.provider,

    schedule(callback) {
      triggerTimeout = callback
      return 1
    },

    unschedule() {
      timerCleared = true
    }
  })

  const pending = engine.start(validDraft())

  await delayed.entered.promise

  triggerTimeout()

  const result = await pending

  assert.equal(result.state.status, S.FAILED)
  assert.equal(result.state.error.code, E.TIMEOUT)
  assert.equal(timerCleared, true)

  delayed.release.resolve()

  await delayed.finished.promise

  engine.dispose()
})

test('reset clears completed analysis results', async () => {
  const engine = createAnalysisEngine({
    provider: createTestAnalysisProvider()
  })

  await engine.start(validDraft())

  assert.equal(engine.reset(), true)
  assert.equal(engine.getState().status, S.IDLE)
  assert.equal(engine.getState().result, null)
  assert.equal(engine.getState().requestId, null)

  engine.dispose()
})

test('reset cannot silently interrupt an active analysis', async () => {
  const delayed = delayedProvider()

  const engine = createAnalysisEngine({
    provider: delayed.provider
  })

  const pending = engine.start(validDraft())

  await delayed.entered.promise

  assert.equal(engine.reset(), false)

  engine.cancel()

  await pending

  delayed.release.resolve()

  await delayed.finished.promise

  engine.dispose()
})

test('dispose cancels active analysis and rejects new work', async () => {
  const delayed = delayedProvider()

  const engine = createAnalysisEngine({
    provider: delayed.provider
  })

  const pending = engine.start(validDraft())

  await delayed.entered.promise

  engine.dispose()

  const cancelled = await pending

  assert.equal(cancelled.state.status, S.CANCELLED)

  const next = await engine.start(validDraft())

  assert.equal(next.accepted, false)
  assert.equal(next.reason, 'disposed')

  delayed.release.resolve()

  await delayed.finished.promise
})

test('unsubscribed listeners receive no further updates', async () => {
  const engine = createAnalysisEngine({
    provider: createTestAnalysisProvider()
  })

  let updates = 0

  const unsubscribe = engine.subscribe(() => {
    updates += 1
  })

  unsubscribe()

  await engine.start(validDraft())

  assert.equal(updates, 0)

  engine.dispose()
})

test('observer exceptions do not interrupt analysis', async () => {
  const engine = createAnalysisEngine({
    provider: createTestAnalysisProvider()
  })

  engine.subscribe(() => {
    throw new Error('Observer failure')
  })

  const result = await engine.start(validDraft())

  assert.equal(result.state.status, S.COMPLETED)

  engine.dispose()
})

test('state snapshots cannot mutate internal analysis state', async () => {
  const engine = createAnalysisEngine({
    provider: createTestAnalysisProvider()
  })

  await engine.start(validDraft())

  const state = engine.getState()

  state.status = S.FAILED
  state.result.sections.overview.data.fields.summary[0].value = 'Changed snapshot'

  assert.equal(engine.getState().status, S.COMPLETED)

  assert.equal(
    engine.getState().result.sections.overview.data.fields.summary[0].value,
    'Test fixture only.'
  )

  engine.dispose()
})

test('provider exceptions do not expose sensitive details', async () => {
  const provider = {
    ...createTestAnalysisProvider(),

    async analyze() {
      throw new Error('Sensitive internal information')
    }
  }

  const engine = createAnalysisEngine({ provider })

  const result = await engine.start(validDraft())

  assert.equal(result.state.status, S.FAILED)

  assert.ok(
    !result.state.error.message.includes('Sensitive')
  )

  engine.dispose()
})

test('reentrant observer transitions reach other observers in order with independent snapshots', async () => {
  const engine = createAnalysisEngine()
  const seen = []
  engine.subscribe(state => {
    if (state.status === S.READY) engine.cancel()
    state.status = 'mutated'
  })
  engine.subscribe(state => seen.push(state.status))

  assert.equal((await engine.start(validDraft())).state.status, S.CANCELLED)
  assert.deepEqual(seen, [S.VALIDATING, S.READY, S.CANCELLED])
})

test('disposal rejects new starts from a synchronous abort handler', async () => {
  const entered = deferred()
  const release = deferred()
  const provider = createTestAnalysisProvider()
  let reentrant
  const engine = createAnalysisEngine({
    provider: {
      ...provider,
      async analyze(_request, { signal }) {
        signal.addEventListener('abort', () => {
          reentrant = engine.start(validDraft())
          release.resolve()
        }, { once: true })
        entered.resolve()
        await release.promise
      }
    }
  })
  const pending = engine.start(validDraft())
  await entered.promise
  engine.dispose()

  assert.equal((await pending).state.status, S.CANCELLED)
  assert.equal((await reentrant).reason, 'disposed')
  assert.equal(engine.getState().status, S.IDLE)
})

test('a synchronous timeout clears the returned timer handle and skips execution', async () => {
  const provider = createTestAnalysisProvider()
  const cleared = []
  const engine = createAnalysisEngine({
    provider,
    schedule(callback) {
      callback()
      return 42
    },
    unschedule: timer => cleared.push(timer)
  })

  assert.equal((await engine.start(validDraft())).state.error.code, E.TIMEOUT)
  assert.deepEqual(cleared, [42])
  assert.equal(provider.getCallCount(), 0)
})

test('scheduler exceptions settle the run with a safe error', async () => {
  const engine = createAnalysisEngine({
    schedule() { throw new Error('Private scheduler detail') }
  })
  const { state } = await engine.start(validDraft())
  assert.equal(state.status, S.FAILED)
  assert.equal(state.error.message, 'An unexpected analysis error occurred.')
})

test('provider mutation cannot change the request identity or output language used for validation', async () => {
  const provider = createTestAnalysisProvider()
  const engine = createAnalysisEngine({
    provider: {
      ...provider,
      analyze(request, options) {
        request.outputLanguage = 'ja'
        request.requestId = 'different-request'
        return provider.analyze(request, options)
      }
    }
  })

  const { state } = await engine.start(validDraft())
  assert.equal(state.error.code, E.INVALID_RESPONSE)
  assert.equal(state.result, null)
})

test('timer cleanup exceptions do not prevent aborting or notifying observers', async () => {
  const entered = deferred()
  const provider = createTestAnalysisProvider({
    wait: signal => new Promise(resolve => {
      signal.addEventListener('abort', resolve, { once: true })
      entered.resolve(signal)
    })
  })
  const seen = []
  const engine = createAnalysisEngine({
    provider,
    schedule: () => 1,
    unschedule() { throw new Error('Cleanup failed') }
  })
  engine.subscribe(state => seen.push(state.status))
  const pending = engine.start(validDraft())
  const signal = await entered.promise

  assert.equal(engine.cancel(), true)
  assert.equal(signal.aborted, true)
  assert.equal((await pending).state.status, S.CANCELLED)
  assert.equal(seen.at(-1), S.CANCELLED)
})
