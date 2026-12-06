import { useLayoutEffect, useId, useRef, useState } from 'react'
import { Trash2, X } from 'lucide-react'
import { isCVWorkspaceActive } from '../../../services/cvWorkspace'
import { publishAssessmentDeletion } from '../../../services/assessment/assessmentDeletionEvents'
import { AssessmentDraftChangedError, CompletedAssessmentChangedError, assessmentRepository } from '../../../services/assessment/assessmentRepository'
import { restoreAssessmentDraft } from '../../../services/assessment/assessmentDraft'

export default function AssessmentDeleteControl({
  workspaceId, sessionId, draft, onDeleted, disabled = false, completion, completionDate,
  repository = assessmentRepository, isAuthorized = isCVWorkspaceActive, onRefresh
}) {
  const titleId = useId()
  const descriptionId = useId()
  const noticeId = useId()
  const dialog = useRef(null)
  const cancelButton = useRef(null)
  const operation = useRef(null)
  const [expected, setExpected] = useState(null)
  const [status, setStatus] = useState('idle')

  useLayoutEffect(() => () => operation.current?.abort(), [])

  function open(event) {
    event.currentTarget.focus()
    setExpected(completion ?? draft)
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
    const isCurrent = () => modal.isConnected && modal.open && !controller.signal.aborted &&
      isAuthorized(workspaceId)
    function finish() {
      if (repository === assessmentRepository) publishAssessmentDeletion(workspaceId, sessionId)
      if (isCurrent()) {
        modal.close()
        onDeleted()
      }
    }

    try {
      if (completion) {
        if (checkOnly) {
          const deleted = await repository.wasCompletedDeleted(workspaceId, sessionId, controller.signal)
          if (!isCurrent()) return
          if (deleted) finish()
          else if (status === 'changed' || status === 'check-failed') {
            modal.close()
            onRefresh()
          } else setStatus('failed')
        } else {
          await repository.deleteCompleted(workspaceId, sessionId, expected, controller.signal)
          finish()
        }
        return
      }
      if (checkOnly) {
        if (await assessmentRepository.getSessionStatus(workspaceId, sessionId) === 'deleted') {
          if (isCurrent()) finish()
          return
        }
        const current = await assessmentRepository.get(workspaceId, sessionId)
        if (!isCurrent()) return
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
      finish()
    } catch (error) {
      if (!isCurrent()) {
        if (completion && !controller.signal.aborted && !isAuthorized(workspaceId)) onRefresh()
        return
      }
      if (completion) {
        if (error instanceof CompletedAssessmentChangedError) setStatus('changed')
        else if (checkOnly) setStatus(status === 'uncertain' ? 'uncertain' : 'check-failed')
        else {
          try {
            const deleted = await repository.wasCompletedDeleted(workspaceId, sessionId, controller.signal)
            if (isCurrent()) {
              if (deleted) finish()
              else setStatus('failed')
            }
          } catch {
            if (isCurrent()) setStatus('uncertain')
            else if (!controller.signal.aborted && !isAuthorized(workspaceId)) onRefresh()
          }
        }
        return
      }
      if (checkOnly || error instanceof AssessmentDraftChangedError) {
        setStatus(checkOnly ? (status === 'uncertain' ? 'uncertain' : 'check-failed') : 'changed')
        return
      }
      try {
        const storedStatus = await assessmentRepository.getSessionStatus(workspaceId, sessionId)
        if (!isCurrent()) return
        if (storedStatus === 'deleted') finish()
        else setStatus(storedStatus === 'completed' ? 'completed' : 'failed')
      } catch {
        if (isCurrent()) setStatus('uncertain')
      }
    } finally {
      operation.current = null
    }
  }

  const busy = status === 'checking' || status === 'deleting'
  const needsCheck = ['changed', 'check-failed', 'uncertain'].includes(status)
  const cannotDelete = status === 'completed' || status === 'missing'

  function containTab(event) {
    if (event.key !== 'Tab') return
    const buttons = [...event.currentTarget.querySelectorAll('button:enabled')]
    const first = buttons[0]
    const last = buttons.at(-1)
    if (!first || (event.shiftKey ? event.target === first : event.target === last)) {
      event.preventDefault()
      const target = event.shiftKey ? last : first
      target?.focus()
    }
  }

  return (
    <div className="career-test-assessment-delete">
      <button className="career-test-assessment-delete-trigger" type="button" aria-label={completion ? `Delete Assessment from ${completionDate}` : "Delete Assessment"}
        title="Delete Assessment" aria-haspopup="dialog" disabled={disabled} onClick={open}>
        <Trash2 size={20} aria-hidden="true" />
      </button>
      <dialog ref={dialog} className="career-test-assessment-delete-dialog"
        aria-labelledby={titleId} aria-describedby={`${descriptionId} ${noticeId}`}
        onKeyDown={containTab}
        onCancel={event => { if (operation.current) event.preventDefault() }}>
        <div className="career-test-save-exit-content">
          <div className="career-test-assessment-delete-heading">
            <span className="career-test-assessment-delete-icon"><Trash2 size={24} aria-hidden="true" /></span>
            <button type="button" className="career-test-assessment-delete-close" aria-label="Close delete confirmation"
              disabled={busy} onClick={() => dialog.current.close()}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <h2 id={titleId}>Delete Assessment?</h2>
          <p id={descriptionId}>{completion ? `Are you sure you want to delete your assessment from ${completionDate}?`
            : 'Your current assessment and all its answers will be deleted. This action cannot be undone.'}</p>
          <p id={noticeId}>{completion ? 'This assessment and its associated results will no longer be available after deletion.'
            : 'Your previous completed assessments and results will not be affected.'}</p>
          {status === 'failed' && <p role="alert">Unable to delete this assessment. You can try again.</p>}
          {status === 'uncertain' && <p role="alert">Unable to confirm whether this assessment was deleted. Check its status before trying again.</p>}
          {status === 'changed' && <p role="alert">{completion ? 'This assessment has changed. Refresh history before confirming again.' : 'Saved progress has changed. Check it again before deleting.'}</p>}
          {status === 'check-failed' && <p role="alert">{completion ? 'Unable to check this assessment. You can try again.' : 'Unable to check saved progress. You can try again.'}</p>}
          {status === 'completed' && <p role="alert">This assessment has been completed.</p>}
          {status === 'missing' && <p role="alert">This saved assessment is no longer available.</p>}
          {status === 'rechecked' && <p role="status">Saved progress was checked. Confirm to delete this assessment.</p>}
          <div className="career-test-save-exit-actions">
            <button ref={cancelButton} type="button" disabled={busy} onClick={() => dialog.current.close()}>Cancel</button>
            {!cannotDelete && (
              <button type="button" disabled={busy} onClick={() => run(needsCheck)}>
                {busy ? <span role="status">{status === 'deleting' ? 'Deleting...' : 'Checking...'}</span>
                  : status === 'uncertain' ? 'Check Status' : needsCheck ? 'Check Again' : 'Delete Assessment'}
              </button>
            )}
          </div>
        </div>
      </dialog>
    </div>
  )
}
