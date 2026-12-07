import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { cvRepository } from '../../services/cvRepository'
import { isCVWorkspaceActive } from '../../services/cvWorkspace'
import { isSelectableOptimizationCV } from './analyze-cv/utils/savedCVDetails'
import CVSourcePicker from './analyze-cv/input/CVSourcePicker'

export default function OptimizeCVSelection({ selection, workspaceId, onSelectionChange, onBack, onContinue }) {
  const [initialSavedId] = useState(() => selection?.record?.id)
  const [status, setStatus] = useState(initialSavedId ? 'pending' : 'missing')
  const heading = useRef(null)
  const request = useRef(0)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')
  const canContinue = status === 'valid' && selection && !checking && Boolean(workspaceId)

  useEffect(() => () => { request.current++ }, [])

  async function continueToSettings() {
    if (!canContinue) return
    const current = ++request.current
    setChecking(true)
    setError('')
    try {
      const record = selection.source === 'saved'
        ? await cvRepository.get(workspaceId, selection.record.id) : null
      if (current !== request.current) return
      if (!isCVWorkspaceActive(workspaceId) || (selection.source === 'saved' && !isSelectableOptimizationCV(record))) {
        onSelectionChange(null)
        setError('This CV is no longer available. Choose another CV to continue.')
        return
      }
      onContinue(record ? { source: 'saved', record } : selection)
    } catch {
      if (current === request.current) setError('Could not verify the saved CV. Try again or choose another CV.')
    } finally {
      if (current === request.current) setChecking(false)
    }
  }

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

      <fieldset className="optimize-selection-source" disabled={checking}>
        <CVSourcePicker optimization savedCVId={initialSavedId} selection={selection}
        onSelectionChange={onSelectionChange} onStatusChange={setStatus} />
      </fieldset>

      <footer className="optimize-cv-panel">
        <div className="optimize-cv-actions">
          <button type="button" className="optimize-cv-primary" onClick={continueToSettings} disabled={!canContinue} aria-describedby="optimize-continue-status">
            Continue <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
        <p id="optimize-continue-status" role="status">
          {checking ? 'Verifying your CV…' : !canContinue ? 'Select an available CV to continue.' : 'Next, choose your optimization preferences.'}
        </p>
        {error && <p role="alert">{error}</p>}
      </footer>
    </section>
  )
}
