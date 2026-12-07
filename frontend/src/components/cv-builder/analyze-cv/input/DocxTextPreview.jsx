import { useState, useEffect } from 'react'
import { CVDialog } from '../../my-cvs/CVManagementDialog'
import { cvFileErrors, readDocxPreviewXML } from './cvFileValidation'

const wordNamespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const textLimit = 50_000

export default function DocxTextPreview({ file, onClose }) {
  const [preview, setPreview] = useState(null)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const xml = await readDocxPreviewXML(file)
        if (/<!DOCTYPE/i.test(xml)) throw new Error(cvFileErrors.preview)
        const document = new DOMParser().parseFromString(xml, 'application/xml')
        const paragraphs = document.getElementsByTagNameNS(wordNamespace, 'p')
        const text = Array.from(paragraphs, paragraph =>
          Array.from(paragraph.getElementsByTagNameNS(wordNamespace, 't'), node => node.textContent).join('')
        ).join('\n').trim()
        if (active) setPreview(text)
      } catch {
        if (active) setPreview('')
      }
    }
    load()
    return () => { active = false }
  }, [file])

  return (
    <CVDialog label="DOCX text preview" className="analyze-cv-picker-dialog optimize-docx-preview" onClose={onClose}>
      <header className="analyze-cv-picker-header">
        <div><h2 dir="auto">{file.name}</h2><p>Text preview. Formatting and images are omitted.</p></div>
        <button type="button" className="analyze-cv-button" onClick={onClose}>Close</button>
      </header>
      {preview === null ? <p role="status">Preparing preview…</p>
        : preview ? <div className="optimize-docx-text" role="region" aria-label="Document text" tabIndex={0}>
          <p dir="auto">{preview.slice(0, textLimit)}</p>
          {preview.length > textLimit && <p>Preview truncated.</p>}
        </div>
          : <p role="status">A readable text preview is unavailable for this document.</p>}
    </CVDialog>
  )
}
