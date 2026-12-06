import { useEffect, useId, useRef } from 'react'

export default function AssessmentConfirmationDialog({ title, children, onCancel, busy, cancelLabel = 'Cancel' }) {
  const dialog = useRef(null)
  const cancel = useRef(null)
  const headingId = useId()

  useEffect(() => {
    const element = dialog.current
    const returnFocus = document.activeElement
    element.showModal()
    cancel.current?.focus()
    return () => {
      element.close()
      returnFocus?.focus()
    }
  }, [])

  return (
    <dialog
      ref={dialog} className="skill-profile__panel skill-assessment__dialog" aria-labelledby={headingId}
      onCancel={event => { event.preventDefault(); if (!busy) onCancel() }}
    >
      <div className="skill-assessment__setup">
        <h2 id={headingId}>{title}</h2>
        {children}
        <button
          ref={cancel} type="button" className="skill-profile__back"
          disabled={busy} onClick={onCancel}
        >
          {cancelLabel}
        </button>
      </div>
    </dialog>
  )
}
