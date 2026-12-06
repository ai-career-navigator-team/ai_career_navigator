import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { restoreAssessmentSessionClock } from './assessmentSession.js'

export default function useAssessmentRecordActions(repository, scope, getResumePath, reload) {
  const navigate = useNavigate()
  const [resumeError, setResumeError] = useState(null)
  const [resuming, setResuming] = useState(false)
  const [selected, setSelected] = useState(null)
  const [busy, setBusy] = useState(false)
  const [discardError, setDiscardError] = useState(null)

  async function resume(record) {
    if (['submitting', 'submitted'].includes(record.submission?.status)) {
      navigate(getResumePath(record.id))
      return
    }
    setResuming(true)
    setResumeError(null)
    try {
      const session = restoreAssessmentSessionClock(record.session, Date.now(), true)
      await repository.save(scope, session, record.revision)
      navigate(getResumePath(record.id))
    } catch {
      setResumeError('Unable to resume this assessment. Review the latest saved progress and try again.')
      await reload()
    } finally {
      setResuming(false)
    }
  }

  function select(record, skill) {
    setSelected({ record, skill })
    setDiscardError(null)
  }

  async function discard() {
    setBusy(true)
    setDiscardError(null)
    try {
      await repository.discard(scope, selected.record.id, selected.record.revision)
      setSelected(null)
    } catch (error) {
      setDiscardError(error.code === 'conflict' || error.code === 'missing'
        ? 'The saved session changed in another tab. Close this dialog and review the latest records.'
        : 'Unable to discard this assessment. Try again.')
    } finally {
      await reload()
      setBusy(false)
    }
  }

  return {
    resume, resumeError, resuming, select,
    dialog: { selected, busy, error: discardError, discard, cancel: () => setSelected(null) },
  }
}
