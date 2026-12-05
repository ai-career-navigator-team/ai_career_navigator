import { useId, useRef, useState } from 'react'

export default function AssessmentStartNewDialog({
  dialogRef, onStartNew, onResume, onClose, onDismiss, onRetry, checking = false, checkError,
  title = 'Start a new assessment?', description = 'Your current saved progress will be lost.',
  confirmLabel = 'Start New', allowCancelWhileStarting = false, children
}) {
  const titleId = useId()
  const descriptionId = useId()
  const pending = useRef(null)
  const [starting, setStarting] = useState(false)
  const [failure, setFailure] = useState('')

  function reset() {
    pending.current = null
    setStarting(false)
    setFailure('')
  }

  function dismiss() {
    reset()
    onDismiss?.()
  }

  async function confirm(action, errorMessage) {
    if (pending.current) return
    const dialog = dialogRef.current
    const token = {}
    pending.current = token
    setStarting(true)
    setFailure('')

    try {
      await action(dialog)
    } catch {
      if (pending.current === token && dialog.isConnected && dialog.open) {
        setFailure(errorMessage)
      }
    } finally {
      if (pending.current === token) {
        pending.current = null
        if (dialog.isConnected) setStarting(false)
      }
    }
  }

  return (
    <dialog
      className="career-test-save-exit-dialog"
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={event => {
        if (pending.current && !allowCancelWhileStarting) event.preventDefault()
        else dismiss()
      }}
      onClose={event => {
        if (event.currentTarget.open) return
        reset()
        onClose?.()
      }}
    >
      <div className="career-test-save-exit-content">
        <h2 id={titleId}>{title}</h2>
        <p id={descriptionId}>{description}</p>
        {children}
        {checking && <p role="status">Checking for a saved assessment...</p>}
        {(checkError || failure) && <p role="alert">{checkError || failure}</p>}
        <div className="career-test-save-exit-actions">
          <button type="button" disabled={starting && !allowCancelWhileStarting} onClick={() => {
            dismiss()
            dialogRef.current.close()
          }}>Cancel</button>
          {onResume && <button type="button" disabled={starting}
            onClick={() => confirm(onResume, 'Unable to resume this assessment. Please try again.')}>Resume Assessment</button>}
          {checkError && onRetry && <button type="button" onClick={() => { setFailure(''); onRetry() }}>Check Again</button>}
          {!checking && !checkError && (
            <button type="button" disabled={starting}
              onClick={() => confirm(onStartNew, 'Unable to start a new assessment. Please try again.')}>
              {starting ? <span role="status">Starting...</span> : confirmLabel}
            </button>
          )}
        </div>
      </div>
    </dialog>
  )
}
