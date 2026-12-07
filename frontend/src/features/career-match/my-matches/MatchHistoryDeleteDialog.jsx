import { useEffect, useRef } from 'react'
import { Trash2 } from 'lucide-react'

function MatchHistoryDeleteDialog({ request, error, onCancel, onConfirm }) {
  const dialogRef = useRef(null)
  const cancelRef = useRef(null)
  const isClear = request.type === 'all'

  useEffect(() => {
    const element = dialogRef.current
    const previousFocus = document.activeElement

    element.showModal()
    cancelRef.current?.focus()

    return () => {
      element.close()

      if (previousFocus?.isConnected) {
        previousFocus.focus()
      } else {
        document.getElementById('match-history-title')?.focus()
      }
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="match-history-delete-dialog"
      aria-labelledby="history-delete-title"
      aria-describedby="history-delete-description"
      onCancel={event => {
        event.preventDefault()
        onCancel()
      }}
    >
      <div className="match-history-delete-dialog__content">
        <span className="match-history-delete-dialog__icon" aria-hidden="true">
          <Trash2 size={25} />
        </span>

        <h2 id="history-delete-title">
          {isClear ? 'Clear Match History?' : 'Delete Match Result?'}
        </h2>

        <p id="history-delete-description">
          {isClear
            ? 'All your historical match results will be permanently deleted.'
            : 'This historical result will be permanently deleted.'}
          {' '}This action cannot be undone.
        </p>

        {!isClear && request.generatedAt && (
          <p>{new Date(request.generatedAt).toLocaleString()}</p>
        )}

        <p className="match-history-delete-dialog__notice">
          Your current matches and saved careers will not be affected.
        </p>

        {error && (
          <p className="match-history-delete-dialog__error" role="alert">
            {error}
          </p>
        )}

        <div className="match-history-delete-dialog__actions">
          <button ref={cancelRef} type="button" onClick={onCancel}>
            Cancel
          </button>

          <button
            type="button"
            className="match-history-delete-dialog__confirm"
            onClick={onConfirm}
          >
            {isClear ? 'Clear History' : 'Delete Result'}
          </button>
        </div>
      </div>
    </dialog>
  )
}

export default MatchHistoryDeleteDialog
