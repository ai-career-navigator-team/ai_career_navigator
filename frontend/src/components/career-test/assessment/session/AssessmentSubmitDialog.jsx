import { useId } from 'react'
import { ArrowRight, ClipboardCheck } from 'lucide-react'
import { AssessmentProgressMeter } from './AssessmentProgress'

export default function AssessmentSubmitDialog({ dialogRef, progress, state, onConfirm, onClose }) {
  const titleId = useId()
  const descriptionId = useId()
  const pending = state === 'pending'
  const failed = state === 'failed'

  return (
    <dialog
      className="career-test-submit-dialog"
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={event => { if (pending) event.preventDefault() }}
      onClose={onClose}
    >
      <div className="career-test-save-exit-content">
        <span className="career-test-completion-icon"><ClipboardCheck size={24} aria-hidden="true" /></span>
        <h2 id={titleId}>Submit Assessment?</h2>
        <p id={descriptionId}>You won't be able to edit your answers after submission.</p>
        <div className="career-test-session-progress career-test-save-exit-progress">
          <div className="career-test-session-progress-summary">
            <span>Assessment progress</span>
            <span>{progress.percentage}%</span>
          </div>
          <AssessmentProgressMeter progress={progress} />
        </div>
        {failed && <p role="alert">Unable to submit your assessment. Please try again.</p>}
        <div className="career-test-save-exit-actions">
          <button type="button" autoFocus disabled={pending} onClick={() => dialogRef.current.close()}>Cancel</button>
          <button type="button" disabled={pending} onClick={onConfirm}>
            {pending ? <span role="status">Submitting...</span> : failed ? 'Retry' : 'Submit'}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </dialog>
  )
}
