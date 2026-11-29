import { useEffect, useState } from 'react'
import { useSession } from '../../session/session'

export default function useDemoResource(path, { pollWhileProcessing = false } = {}) {
  const { request } = useSession()
  const [result, setResult] = useState(null)
  const current = result?.path === path ? result : null
  const data = current?.data ?? null
  const error = current?.error ?? null
  const setData = (value) => setResult({ path, data: value })
  const [revision, setRevision] = useState(0)
  const reload = () => setRevision((value) => value + 1)
  const processing = pollWhileProcessing && Boolean(data?.session?.processing)

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    function read() {
      request(path, { signal: controller.signal }).then((result) => {
        if (controller.signal.aborted) return
        setResult({ path, data: result })
      }).catch((failure) => {
        if (!controller.signal.aborted) {
          setResult((previous) => ({ path, data: previous?.path === path ? previous.data : null, error: failure }))
        }
      })
    }
    read()
    const timer = processing ? setInterval(read, 2000) : undefined
    return () => {
      controller.abort()
      clearInterval(timer)
    }
  }, [path, request, revision, processing])

  return { data, error, loading: Boolean(path && !data && !error), setData, reload }
}
