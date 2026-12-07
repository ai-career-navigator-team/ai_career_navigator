import { useRef, useState } from 'react'
import { useSession } from '../../session/session'

export function useMutation() {
  const { request } = useSession()
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)
  async function run(operation) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      await operation(request)
      setSaved(true)
    } catch (failure) {
      setError(failure)
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return { run, busy, error, saved }
}

export const isUuid = value => typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)

export const pathId = (value) => encodeURIComponent(value)

export function httpsLink(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null
  } catch {
    return null
  }
}
