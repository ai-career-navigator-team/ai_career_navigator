import { useCallback, useEffect, useRef, useState } from 'react'

export default function useAssessmentSessionRecords(repository, scope) {
  const [state, setState] = useState({ records: [], incompatible: 0, loading: true, error: null })
  const request = useRef({ sequence: 0 })
  const reload = useCallback(async () => {
    const current = ++request.current.sequence
    try {
      const result = await repository.list(scope)
      if (current === request.current.sequence) setState({ ...result, loading: false, error: null })
    } catch (error) {
      if (current === request.current.sequence) setState(previous => ({ ...previous, loading: false, error }))
    }
  }, [repository, scope])

  useEffect(() => {
    const tracker = request.current
    let active = true
    queueMicrotask(() => { if (active) reload() })
    const unsubscribe = repository.subscribe(scope, reload)
    window.addEventListener('focus', reload)
    return () => {
      active = false
      tracker.sequence++
      unsubscribe()
      window.removeEventListener('focus', reload)
    }
  }, [reload, repository, scope])

  return { ...state, reload }
}
