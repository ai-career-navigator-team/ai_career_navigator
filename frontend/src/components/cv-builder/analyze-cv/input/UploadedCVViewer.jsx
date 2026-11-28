import { useEffect, useId, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { cvFileErrors } from './cvFileValidation'

export default function UploadedCVViewer({ fileName, url, onClose }) {
  const dialog = useRef(null)
  const close = useRef(null)
  const label = useId()
  const [inlineFailed, setInlineFailed] = useState(false)
  const canEmbed = navigator.pdfViewerEnabled !== false && !inlineFailed

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    close.current.focus()
    return () => { if (element.open) element.close() }
  }, [])

  return (
    <dialog ref={dialog} className="analyze-cv-pdf-dialog" aria-labelledby={label}
      onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation() }}
      onClose={event => { if (!event.currentTarget.open) onClose() }}>
      <header>
        <h2 id={label} dir="auto">{fileName}</h2>
        <button ref={close} type="button" className="analyze-cv-button analyze-cv-icon-button"
          aria-label="Close preview" title="Close preview" onClick={() => dialog.current.close()}>
          <X size={19} aria-hidden="true" />
        </button>
      </header>
      {!canEmbed && <p role="status">{cvFileErrors.preview}</p>}
      {canEmbed && <iframe src={url} title="PDF preview" onError={() => setInlineFailed(true)} />}
      <footer>
        <a href={url} target="_blank" rel="noopener noreferrer" className="analyze-cv-button">Open PDF in new tab</a>
      </footer>
    </dialog>
  )
}
