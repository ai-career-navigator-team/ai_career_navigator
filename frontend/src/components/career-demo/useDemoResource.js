import { useEffect, useState } from 'react'
import { useSession } from '../../session/session'

export default function useDemoResource(path, { pollWhileProcessing = false } = {}) {
  const { request } = useSession()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [revision, setRevision] = useState(0)
  const reload = () => setRevision((value) => value + 1)
  const processing = pollWhileProcessing && Boolean(data?.session?.processing)

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    function read() {
      request(path, { signal: controller.signal }).then((result) => {
        if (controller.signal.aborted) return
        setData(result)
        setError(null)
      }).catch((failure) => {
        if (!controller.signal.aborted) setError(failure)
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
