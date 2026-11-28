import { CloudUpload, FolderOpen, X } from 'lucide-react'
import { CVDialog } from '../../my-cvs/CVManagementDialog'

export default function ChangeCVDialog({ onUpload, onSaved, onClose }) {
  return (
    <CVDialog label="Change CV" className="analyze-cv-picker-dialog analyze-cv-change-dialog" onClose={onClose}>
      <header className="analyze-cv-picker-header">
        <div><h2>Change CV</h2><p>Choose a source for your replacement CV.</p></div>
        <button type="button" className="analyze-cv-button analyze-cv-icon-button" aria-label="Close change CV" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <div className="analyze-cv-selected-actions">
        <button type="button" className="analyze-cv-button" onClick={onUpload}><CloudUpload size={18} aria-hidden="true" /> Upload CV</button>
        <button type="button" className="analyze-cv-button" onClick={onSaved}><FolderOpen size={18} aria-hidden="true" /> My CVs</button>
      </div>
      <footer className="analyze-cv-picker-footer">
        <button type="button" className="analyze-cv-button" onClick={onClose}>Cancel</button>
      </footer>
    </CVDialog>
  )
}
