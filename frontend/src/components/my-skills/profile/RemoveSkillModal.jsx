import { useId, useRef } from 'react'
import SkillDialog from './SkillDialog'
import useSkillMutation, { getSkillMutationMessage } from './useSkillMutation.js'

export default function RemoveSkillModal({ skill, hasAttempts, onRemove, onDismiss }) {
  const id = useId()
  const cancelRef = useRef(null)
  const { pending, error, perform, isPending } = useSkillMutation()
  const storageMessage = getSkillMutationMessage(error, 'remove')

  function dismiss() {
    if (!isPending()) onDismiss()
  }

  function confirm(event) {
    event.preventDefault()
    void perform(() => onRemove(skill), onDismiss)
  }

  return (
    <SkillDialog
      className="remove-skill-dialog"
      titleId={`${id}-title`}
      descriptionId={`${id}-description`}
      initialFocus={cancelRef}
      onDismiss={dismiss}
    >
      <h2 id={`${id}-title`}>Remove Skill?</h2>
      <form onSubmit={confirm}>
        <div id={`${id}-description`} className="remove-skill-dialog__description">
          <p>Are you sure you want to remove <strong>{skill.name}</strong> from your skill profile?</p>
          {skill.assessment && (
            <p>
              {skill.assessment.status === 'completed'
                ? 'The completed assessment record for this skill will also be removed.'
                : 'The in-progress assessment for this skill will also be removed.'}
            </p>
          )}
          {hasAttempts && <p>Saved attempts remain in Assessment History under an unavailable skill.</p>}
          <p><strong>This action cannot be undone.</strong></p>
        </div>
        {pending && <p role="status">Removing skill…</p>}
        {storageMessage && <p className="add-skill-dialog__error" role="alert">{storageMessage}</p>}
        <div className="skill-dialog__actions">
          <button ref={cancelRef} type="button" onClick={dismiss} aria-disabled={pending || undefined}>Cancel</button>
          <button type="submit" className="skill-dialog__destructive" aria-disabled={pending || undefined}>Remove Skill</button>
        </div>
      </form>
    </SkillDialog>
  )
}
