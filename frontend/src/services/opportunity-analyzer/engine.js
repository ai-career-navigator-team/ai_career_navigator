import {
  ANALYSIS_ERROR as E,
  ANALYSIS_STATUS as S
} from './models.js'

import { buildAnalysisRequest } from './request.js'
import { validateAnalysisResponse } from './response.js'
import { normalizeAnalysisError } from './errors.js'

import {
  getDefaultAnalysisProvider,
  getProviderCapabilities,
  checkProviderAvailability,
  createProviderError
} from './provider.js'

import {
  createAnalysisState,
  transitionAnalysisState,
  isAnalysisTerminal
} from './lifecycle.js'

export function createAnalysisEngine({
  provider = getDefaultAnalysisProvider(),
  timeoutMs = 30_000,
  schedule = (callback, delay) => setTimeout(callback, delay),
  unschedule = timer => clearTimeout(timer),
  requestOptions = {}
} = {}) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new Error('Invalid analysis timeout.')
  }

  let state = createAnalysisState()
  let active = null
  let disposed = false

  const listeners = new Set()
  const notifications = []
  let publishing = false

  function snapshot() {
    return structuredClone(state)
  }

  function publish() {
    if (!listeners.size) return

    notifications.push({ state, listeners: [...listeners] })
    if (publishing) return

    publishing = true
    try {
      while (notifications.length) {
        const notification = notifications.shift()
        for (const listener of notification.listeners) {
          if (!listeners.has(listener)) continue
          try {
            listener(structuredClone(notification.state))
          } catch {
            // Observer failures must not interrupt analysis.
          }
        }
      }
    } finally {
      publishing = false
    }
  }

  function move(status, changes = {}) {
    state = transitionAnalysisState(
      state,
      status,
      changes
    )

    publish()
  }

  function isCurrent(run) {
    return !disposed && active === run
  }

  function clearTimer(timer) {
    try {
      unschedule(timer)
    } catch {
      // A settled run stays settled even if its scheduler cannot clean up.
    }
  }

  function finish(run, status, changes = {}) {
    if (active !== run) return false

    active = null

    state = transitionAnalysisState(
      state,
      status,
      changes
    )

    run.resolve({
      accepted: true,
      state: snapshot()
    })

    if (run.timer !== null) clearTimer(run.timer)

    publish()

    return true
  }

  function fail(run, code, message, recoverable = true) {
    return finish(run, S.FAILED, {
      result: null,
      error: createProviderError(
        code,
        message,
        recoverable
      )
    })
  }

  function abortRun(run, code, message) {
    if (active !== run) return false

    const status = code === E.CANCELLED
      ? S.CANCELLED
      : S.FAILED

    const finished = finish(run, status, {
      result: null,
      error: createProviderError(code, message, true)
    })

    run.controller.abort()

    return finished
  }

  async function execute(run, draft) {
    try {
      if (!isCurrent(run)) return

      const built = buildAnalysisRequest(
        draft,
        requestOptions
      )

      if (!built.ok) {
        finish(run, S.FAILED, {
          error: built.error
        })

        return
      }

      const request = built.request

      move(S.READY, {
        requestId: request.requestId
      })

      if (!isCurrent(run)) return

      const capabilities = getProviderCapabilities(provider)

      if (!capabilities?.analysis) {
        finish(run, S.UNAVAILABLE, {
          error: createProviderError(
            E.PROVIDER_UNAVAILABLE,
            'Analysis engine requires backend integration.'
          )
        })

        return
      }

      const availability = await checkProviderAvailability(
        provider
      )

      if (!isCurrent(run)) return

      if (!availability.available) {
        finish(run, S.UNAVAILABLE, {
          error: createProviderError(
            E.PROVIDER_UNAVAILABLE,
            'Analysis provider is unavailable.',
            true
          )
        })

        return
      }

      move(S.ANALYZING)

      if (!isCurrent(run)) return

      const providerIdentity = { id: provider.id }
      const response = await provider.analyze(structuredClone(request), {
        signal: run.controller.signal
      })

      if (!isCurrent(run)) return

      if (response?.ok === false) {
        if (response.error?.code === E.CANCELLED) {
          abortRun(
            run,
            E.CANCELLED,
            'Analysis cancelled.'
          )

          return
        }

        if (response.error?.code === E.PROVIDER_UNAVAILABLE) {
          finish(run, S.UNAVAILABLE, {
            error: createProviderError(
              E.PROVIDER_UNAVAILABLE,
              'Analysis provider is unavailable.',
              true
            )
          })

          return
        }

        finish(run, S.FAILED, {
          result: null,
          error: normalizeAnalysisError(response.error)
        })

        return
      }

      const validated = validateAnalysisResponse(
        response,
        request,
        providerIdentity,
        capabilities
      )

      if (!validated.ok) {
        finish(run, S.FAILED, {
          result: null,
          error: normalizeAnalysisError(validated.error)
        })

        return
      }

      finish(run, validated.result.status, {
        result: validated.result,
        request: structuredClone(request),
        error: null
      })
    } catch {
      if (isCurrent(run)) {
        fail(
          run,
          E.UNEXPECTED,
          'An unexpected analysis error occurred.'
        )
      }
    }
  }

  function start(draft) {
    if (disposed || active) {
      return Promise.resolve({
        accepted: false,
        reason: disposed ? 'disposed' : 'busy',
        state: snapshot()
      })
    }

    if (isAnalysisTerminal(state.status)) {
      state = createAnalysisState()
    }

    let resolve

    const promise = new Promise(done => {
      resolve = done
    })

    const run = {
      controller: new AbortController(),
      timer: null,
      resolve
    }

    active = run

    move(S.VALIDATING)

    if (!isCurrent(run)) return promise

    let timer
    try {
      timer = schedule(() => {
        abortRun(
          run,
          E.TIMEOUT,
          'Analysis timed out. Please try again.'
        )
      }, timeoutMs)
    } catch {
      fail(run, E.UNEXPECTED, 'An unexpected analysis error occurred.')
      return promise
    }

    if (!isCurrent(run)) {
      clearTimer(timer)
      return promise
    }

    run.timer = timer
    void execute(run, draft)

    return promise
  }

  function cancel() {
    if (!active) return false

    return abortRun(
      active,
      E.CANCELLED,
      'Analysis cancelled.'
    )
  }

  function reset() {
    if (disposed || active) return false

    if (isAnalysisTerminal(state.status)) {
      move(S.IDLE)
    }

    return true
  }

  function subscribe(listener) {
    if (disposed || typeof listener !== 'function') {
      return () => {}
    }

    listeners.add(listener)

    return () => listeners.delete(listener)
  }

  function dispose() {
    if (disposed) return

    disposed = true
    listeners.clear()
    notifications.length = 0

    if (active) cancel()

    state = createAnalysisState()
  }

  return Object.freeze({
    start,
    cancel,
    reset,
    subscribe,
    dispose,
    getState: snapshot
  })
}
