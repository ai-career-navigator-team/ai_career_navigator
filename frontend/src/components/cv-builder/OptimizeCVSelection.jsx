import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import CVSourcePicker from './analyze-cv/input/CVSourcePicker'

export default function OptimizeCVSelection({ selection, onSelectionChange, onBack }) {
  const [initialSavedId] = useState(() => selection?.record?.id)
  const [status, setStatus] = useState(initialSavedId ? 'pending' : 'missing')
  const heading = useRef(null)

  useEffect(() => { heading.current?.focus() }, [])

  return (
    <section className="optimize-cv analyze-cv" aria-labelledby="optimize-selection-title">
      <button type="button" className="cv-builder-back-button optimize-cv-back" onClick={onBack}>
        <ArrowLeft size={18} aria-hidden="true" /> Back
      </button>

      <header className="optimize-cv-hero">
        <h1 id="optimize-selection-title" ref={heading} tabIndex={-1}>Select Your CV</h1>
        <p>Choose a CV from your workspace or upload a PDF or DOCX.</p>
      </header>

      <CVSourcePicker optimization savedCVId={initialSavedId} selection={selection}
        onSelectionChange={onSelectionChange} onStatusChange={setStatus} />

      <footer className="optimize-cv-panel">
        <div className="optimize-cv-actions">
          <button type="button" className="optimize-cv-primary" disabled aria-describedby="optimize-continue-status">
            Continue <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
        <p id="optimize-continue-status" role="status">
          {status === 'valid'
            ? 'Continue will be available when Optimization Settings is implemented.'
            : 'Select an available CV. Continue will be available when Optimization Settings is implemented.'}
        </p>
      </footer>
    </section>
  )
}
