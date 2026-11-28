import { useId, useRef, useState } from 'react'

export default function AssessmentStartNewDialog({ dialogRef, onStartNew }) {
  const titleId = useId()
  const descriptionId = useId()
  const pending = useRef(false)
  const [starting, setStarting] = useState(false)
  const [failed, setFailed] = useState(false)

  async function confirm() {
    if (pending.current) return
    const dialog = dialogRef.current
    pending.current = true
    setStarting(true)
    setFailed(false)

    try {
      await onStartNew(dialog)
    } catch {
      if (dialog.isConnected) setFailed(true)
    } finally {
      pending.current = false
      if (dialog.isConnected) setStarting(false)
    }
  }

  return (
    <dialog
      className="career-test-save-exit-dialog"
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={event => { if (pending.current) event.preventDefault() }}
      onClose={() => setFailed(false)}
    >
      <div className="career-test-save-exit-content">
        <h2 id={titleId}>Start a new assessment?</h2>
        <p id={descriptionId}>Your current saved progress will be lost.</p>
        {failed && <p role="alert">Unable to start a new assessment. Please try again.</p>}
        <div className="career-test-save-exit-actions">
          <button type="button" disabled={starting} onClick={() => dialogRef.current.close()}>Cancel</button>
          <button type="button" disabled={starting} onClick={confirm}>
            {starting ? <span role="status">Starting...</span> : 'Start New'}
          </button>
        </div>
      </div>
    </dialog>
  )
}
