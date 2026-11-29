import { useLayoutEffect, useRef } from 'react'
import '../../../styles/add-skill-modal.css'

export default function SkillDialog({ className, titleId, descriptionId, initialFocus, onDismiss, children }) {
  const dialogRef = useRef(null)

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    initialFocus.current?.focus()
    return () => dialog.close()
  }, [initialFocus])

  function trapTab(event) {
    if (event.key !== 'Tab') return

    const controls = event.currentTarget.querySelectorAll(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)'
    )
    const first = controls[0]
    const last = controls[controls.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={`skill-dialog ${className}`}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={event => {
        event.preventDefault()
        onDismiss()
      }}
      onKeyDown={trapTab}
    >
      {children}
    </dialog>
  )
}
