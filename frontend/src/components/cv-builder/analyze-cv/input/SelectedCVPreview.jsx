import { CircleCheck, FileText, X } from 'lucide-react'
import CVThumbnail from '../../my-cvs/CVThumbnail'
import { savedCVDate } from '../utils/savedCVDetails'

const fileSize = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })

export default function SelectedCVPreview({ selection, heading, previewButton, onPreview, onChange, onRemove, dropProps, dragging }) {
  const { file, format, record } = selection
  const saved = selection.source === 'saved'
  const size = !file ? null : file.size >= 1_000_000 ? `${fileSize.format(file.size / 1_000_000)} MB` : `${fileSize.format(file.size)} bytes`
  const canPreview = saved || format === 'pdf'

  return (
    <article className="analyze-cv-card analyze-cv-selected" data-dragging={dragging || undefined} {...dropProps}>
      <div className="analyze-cv-selected-header">
        {saved ? <CVThumbnail cv={record} /> : <span className="analyze-cv-icon"><FileText size={23} aria-hidden="true" /></span>}
        <div>
          <h3 ref={heading} tabIndex={-1} dir="auto">{saved ? record.title || 'Untitled CV' : file.name}</h3>
          <p>{saved ? `Source: My CVs · Updated ${savedCVDate(record)}` : `${format.toUpperCase()} · ${size}`}</p>
        </div>
        <button type="button" className="analyze-cv-button analyze-cv-icon-button" onClick={onRemove}
          aria-label="Remove selection" title="Remove selection"><X size={18} aria-hidden="true" /></button>
      </div>
      <p className="analyze-cv-success"><CircleCheck size={17} aria-hidden="true" /> CV selected successfully</p>
      <p className="analyze-cv-support">Ready for analysis · {saved ? 'Completed CV from My CVs.' : 'Preliminary file checks passed.'}</p>
      <div className="analyze-cv-selected-actions">
        <button ref={previewButton} type="button" className="analyze-cv-button" aria-haspopup={canPreview ? 'dialog' : undefined}
          disabled={!canPreview} onClick={onPreview}>Preview CV</button>
        <button type="button" className="analyze-cv-button" aria-haspopup="dialog" onClick={onChange}>Change CV</button>
      </div>
      {!canPreview && <p className="analyze-cv-support">DOCX preview is currently unavailable.</p>}
    </article>
  )
}
