export function createAssessmentSessionSaver(repository, record, { delay = 350 } = {}) {
  let status = { phase: 'saved', record, error: null }
  let pending
  let timer
  let writing
  const listeners = new Set()

  function publish(changes) {
    status = { ...status, ...changes }
    listeners.forEach(listener => listener())
  }

  async function drain() {
    while (pending) {
      const snapshot = pending
      pending = null
      publish({ phase: 'saving', error: null })
      try {
        const saved = await repository.save(record.scope, snapshot, status.record.revision)
        publish({ record: saved })
      } catch (error) {
        pending ??= snapshot
        publish({ phase: 'error', error })
        return false
      }
    }
    publish({ phase: 'saved' })
    return true
  }

  function cancelScheduled() {
    clearTimeout(timer)
  }

  function flush(snapshot) {
    cancelScheduled()
    if (snapshot) pending = snapshot
    if (writing) return writing
    if (!pending) return Promise.resolve(true)
    writing = Promise.resolve().then(drain).finally(() => { writing = null })
    return writing
  }

  function queue(snapshot) {
    pending = snapshot
    if (status.error || writing) return
    publish({ phase: 'unsaved' })
    cancelScheduled()
    timer = setTimeout(flush, delay)
  }

  return {
    queue, flush, cancelScheduled,
    adopt(saved) {
      publish({ record: saved, phase: 'saved', error: null })
    },
    getStatus: () => status,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export function isAssessmentSaveConflict(error) {
  return ['conflict', 'missing', 'incompatible', 'locked'].includes(error?.code)
}
