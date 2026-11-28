import { CloudUpload } from 'lucide-react'

export default function CVUpload({ browseRef, onBrowse, dropProps, dragging }) {
  return (
    <article className="analyze-cv-card analyze-cv-source" data-dragging={dragging || undefined} {...dropProps}>
      <span className="analyze-cv-icon"><CloudUpload size={23} aria-hidden="true" /></span>
      <h3>Upload CV</h3>
      <p>Drag and drop your CV here.</p>
      <button ref={browseRef} type="button" className="analyze-cv-button" onClick={onBrowse}>Browse Files</button>
      <p className="analyze-cv-support">PDF, DOCX · Max 20 MB</p>
    </article>
  )
}
