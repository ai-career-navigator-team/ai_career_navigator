import { useLayoutEffect, useId, useRef, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { isCVWorkspaceActive } from '../../../services/cvWorkspace'
import { publishAssessmentDeletion } from '../../../services/assessment/assessmentDeletionEvents'
import { AssessmentDraftChangedError, assessmentRepository } from '../../../services/assessment/assessmentRepository'
import { restoreAssessmentDraft } from '../../../services/assessment/assessmentDraft'

export default function AssessmentDeleteControl({ workspaceId, sessionId, draft, onDeleted, disabled = false }) {
  const titleId = useId()
  const descriptionId = useId()
  const dialog = useRef(null)
  const cancelButton = useRef(null)
  const operation = useRef(null)
  const [expected, setExpected] = useState(null)
  const [status, setStatus] = useState('idle')

  useLayoutEffect(() => () => operation.current?.abort(), [])

  function open(event) {
    event.currentTarget.focus()
    setExpected(draft)
    setStatus('idle')
    dialog.current.showModal()
    cancelButton.current.focus()
  }

  async function run(checkOnly) {
    if (operation.current) return
    const controller = new AbortController()
    const modal = dialog.current
    operation.current = controller
    setStatus(checkOnly ? 'checking' : 'deleting')
    try {
      if (checkOnly) {
        const current = await assessmentRepository.get(workspaceId, sessionId)
        if (!modal.isConnected || !modal.open || controller.signal.aborted) return
        if (current?.status === 'completed') {
          setStatus('completed')
          return
        }
        if (!current && expected) {
          setStatus('missing')
          return
        }
        setExpected(current ? restoreAssessmentDraft(current, workspaceId) : null)
        setStatus('rechecked')
        return
      }
      await assessmentRepository.deleteInProgress(workspaceId, sessionId, expected, controller.signal)
      publishAssessmentDeletion(workspaceId, sessionId)
      if (modal.isConnected && modal.open && !controller.signal.aborted && isCVWorkspaceActive(workspaceId)) {
        modal.close()
        onDeleted()
      }
    } catch (error) {
      if (modal.isConnected && modal.open && !controller.signal.aborted) {
        setStatus(checkOnly ? 'check-failed' : error instanceof AssessmentDraftChangedError ? 'changed' : 'failed')
      }
    } finally {
      operation.current = null
    }
  }

  const busy = status === 'checking' || status === 'deleting'
  const needsCheck = status === 'changed' || status === 'check-failed'
  const cannotDelete = status === 'completed' || status === 'missing'
  return (
    <div className="career-test-assessment-delete">
      <button className="career-test-assessment-delete-trigger" type="button" aria-label="Delete Assessment"
        aria-haspopup="dialog" disabled={disabled} onClick={open}>
        <Trash2 size={20} aria-hidden="true" />
      </button>
      <dialog ref={dialog} className="career-test-assessment-delete-dialog"
        aria-labelledby={titleId} aria-describedby={descriptionId}
        onCancel={event => { if (operation.current) event.preventDefault() }}>
        <div className="career-test-save-exit-content">
          <Trash2 size={24} aria-hidden="true" />
          <h2 id={titleId}>Delete Assessment?</h2>
          <p id={descriptionId}>This removes the answers and progress for this in-progress assessment.</p>
          {status === 'failed' && <p role="alert">Unable to delete this assessment. You can try again.</p>}
          {status === 'changed' && <p role="alert">Saved progress has changed. Check it again before deleting.</p>}
          {status === 'check-failed' && <p role="alert">Unable to check saved progress. You can try again.</p>}
          {status === 'completed' && <p role="alert">This assessment has been completed.</p>}
          {status === 'missing' && <p role="alert">This saved assessment is no longer available.</p>}
          {status === 'rechecked' && <p role="status">Saved progress was checked. Confirm to delete this assessment.</p>}
          <div className="career-test-save-exit-actions">
            <button ref={cancelButton} type="button" disabled={busy} onClick={() => dialog.current.close()}>Cancel</button>
            {!cannotDelete && (
              <button type="button" disabled={busy} onClick={() => run(needsCheck)}>
                {busy ? <span role="status">{status === 'deleting' ? 'Deleting...' : 'Checking...'}</span>
                  : needsCheck ? 'Check Again' : 'Delete Assessment'}
              </button>
            )}
          </div>
        </div>
      </dialog>
    </div>
  )
}
