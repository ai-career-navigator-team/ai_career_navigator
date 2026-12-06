import { Clock3 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatAssessmentElapsed, getAssessmentElapsedMs } from './assessmentSession.js'

export default function AssessmentElapsedTime({ session, stopped = false, snapshot = false }) {
  const [now, setNow] = useState(() => Date.now())
  const active = session.status === 'active' && !stopped && !snapshot

  useEffect(() => {
    if (!active) return
    const interval = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(interval)
  }, [active])

  return (
    <span>
      <Clock3 size={17} aria-hidden="true" /> Elapsed time {formatAssessmentElapsed(getAssessmentElapsedMs(session, now))}
    </span>
  )
}
