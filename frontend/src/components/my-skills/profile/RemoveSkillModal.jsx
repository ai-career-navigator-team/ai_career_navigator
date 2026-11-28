import { useId, useRef } from 'react'
import SkillDialog from './SkillDialog'

export default function RemoveSkillModal({ skill, onRemove, onDismiss }) {
  const id = useId()
  const cancelRef = useRef(null)
  const submitted = useRef(false)

  function confirm(event) {
    event.preventDefault()
    if (submitted.current) return
    submitted.current = true
    onRemove(skill.id)
    onDismiss()
  }

  return (
    <SkillDialog
      className="remove-skill-dialog"
      titleId={`${id}-title`}
      descriptionId={`${id}-description`}
      initialFocus={cancelRef}
      onDismiss={onDismiss}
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
          <p><strong>This action cannot be undone.</strong></p>
        </div>
        <div className="skill-dialog__actions">
          <button ref={cancelRef} type="button" onClick={onDismiss}>Cancel</button>
          <button type="submit" className="skill-dialog__destructive">Remove Skill</button>
        </div>
      </form>
    </SkillDialog>
  )
}
