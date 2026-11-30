import { useId, useRef, useState } from 'react'
import { Save } from 'lucide-react'
import { AssessmentProgressMeter } from './AssessmentProgress'

export default function AssessmentSaveExitDialog({ dialogRef, progress, onSave, onSaved }) {
  const titleId = useId()
  const descriptionId = useId()
  const pending = useRef(false)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  async function confirmSave() {
    if (pending.current) return

    const dialog = dialogRef.current
    pending.current = true
    setSaving(true)
    setFailed(false)

    try {
      await onSave()
    } catch {
      if (dialog.isConnected) setFailed(true)
      return
    } finally {
      pending.current = false
      if (dialog.isConnected) setSaving(false)
    }

    if (dialog.isConnected && dialog.open) {
      dialog.close()
      onSaved()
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
        <Save size={24} aria-hidden="true" />
        <h2 id={titleId}>Save &amp; Exit?</h2>
        <p id={descriptionId}>Your progress will be saved. You can continue your assessment anytime.</p>
        <div className="career-test-session-progress career-test-save-exit-progress">
          <div className="career-test-session-progress-summary">
            <span>Assessment progress</span>
            <span>{progress.percentage}%</span>
          </div>
          <AssessmentProgressMeter progress={progress} />
        </div>
        {failed && <p role="alert">Unable to save your assessment. Please try again.</p>}
        <div className="career-test-save-exit-actions">
          <button type="button" disabled={saving} onClick={() => dialogRef.current.close()}>Cancel</button>
          <button type="button" disabled={saving} onClick={confirmSave}>
            {saving ? <span role="status">Saving...</span> : 'Save & Exit'}
          </button>
        </div>
      </div>
    </dialog>
  )
}
