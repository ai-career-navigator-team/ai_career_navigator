import { useEffect, useRef, useState } from 'react'
import { useSession } from '../../session/session'

export default function useDemoResource(path, { pollWhileProcessing = false, refreshOnFocus = false } = {}) {
  const { request } = useSession()
  const [result, setResult] = useState(null)
  const current = result?.path === path ? result : null
  const data = current?.data ?? null
  const error = current?.error ?? null
  const localChanges = useRef(0)
  const setData = (value) => {
    localChanges.current++
    setResult({ path, data: value })
  }
  const [revision, setRevision] = useState(0)
  const reload = () => setRevision((value) => value + 1)
  const processing = pollWhileProcessing && Boolean(data?.session?.processing)

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    let reading = false
    function read() {
      if (reading) return
      reading = true
      const version = localChanges.current
      request(path, { signal: controller.signal }).then((result) => {
        if (controller.signal.aborted || localChanges.current !== version) return
        setResult({ path, data: result })
      }).catch((failure) => {
        if (!controller.signal.aborted && localChanges.current === version) {
          setResult((previous) => ({ path, data: previous?.path === path ? previous.data : null, error: failure }))
        }
      }).finally(() => { reading = false })
    }
    read()
    if (refreshOnFocus) window.addEventListener('focus', read)
    const timer = processing ? setInterval(read, 2000) : undefined
    return () => {
      controller.abort()
      window.removeEventListener('focus', read)
      clearInterval(timer)
    }
  }, [path, request, revision, processing, refreshOnFocus])

  return { data, error, loading: Boolean(path && !data && !error), setData, reload }
}
