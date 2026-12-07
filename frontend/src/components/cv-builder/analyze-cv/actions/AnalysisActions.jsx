import { useId, useRef, useState } from 'react'
import { printAnalysisReport } from './printAnalysisReport.js'
import { CVDialog } from '../../my-cvs/CVManagementDialog'

export function AgainDialog({ onClose, onChoose, busy, error, canReuse }) {
  return (
    <CVDialog label="Analyze Again" onClose={onClose} canClose={!busy} className="analysis-action-dialog">
      <h2>Analyze Again</h2>
      <p>Choose a document and review your settings before starting a new analysis.</p>
      <div className="analysis-action-buttons">
        <button type="button" className="analyze-cv-button" disabled={busy || !canReuse} onClick={() => onChoose('same')}>Analyze the same CV</button>
        <button type="button" className="analyze-cv-button" disabled={busy} onClick={() => onChoose('updated')}>Analyze an updated CV</button>
        <button type="button" className="analyze-cv-button" disabled={busy} onClick={() => onChoose('different')}>Analyze a different CV</button>
        <button type="button" className="analyze-cv-button" disabled={busy} onClick={onClose}>Cancel</button>
      </div>
      {!canReuse && <p>The original file or saved revision is unavailable for reuse.</p>}
      {error && <p role="alert">{error}</p>}
    </CVDialog>
  )
}

function CopyDialog({ document, count, onClose, onCopy }) {
  const id = useId()
  const [title, setTitle] = useState(document.name.slice(0, 113).trimEnd() + ' (copy)')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const lock = useRef(false)

  async function submit(event) {
    event.preventDefault()
    if (!title.trim() || lock.current) return
    lock.current = true
    setBusy(true)
    try { await onCopy(title) }
    catch { setError('The source revision or reviewed changes could not be verified. No copy was saved.') }
    finally { lock.current = false; setBusy(false) }
  }

  return (
    <CVDialog label="Improve My CV" onClose={onClose} canClose={!busy} className="analysis-action-dialog">
      <h2>Improve My CV</h2>
      <p>Original document <strong dir="auto">{document.name}</strong></p>
      <p>Your original CV stays unchanged. The copy is created only when you save in the editor.</p>
      <p>{count ? count + ' reviewed suggestions will be included.' : 'The editor will start with an unchanged copy.'}</p>
      <form onSubmit={submit}>
        <label htmlFor={id}>New CV name</label>
        <input id={id} autoFocus value={title} maxLength={120} disabled={busy} onChange={event => setTitle(event.target.value)} />
        <div className="analysis-action-buttons">
          <button type="submit" className="analyze-cv-button analysis-use-suggestion" disabled={!title.trim() || busy}>Open editable copy</button>
          <button type="button" className="analyze-cv-button" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
      {error && <p role="alert">{error}</p>}
    </CVDialog>
  )
}

export default function AnalysisActions({ result, actions, workingCopy }) {
  const [dialog, setDialog] = useState(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const focus = useRef(null)
  const document = actions?.copyDocument ?? result.context.document
  const historical = Boolean(actions?.historical)

  function close() {
    setDialog(null)
    requestAnimationFrame(() => focus.current?.focus())
  }

  async function save() {
    setBusy(true)
    try {
      await actions.saveAnalysis()
      setStatus(actions.simulated ? 'Simulated report saved in memory.' : 'Analysis saved in this browser workspace.')
      close()
    } catch { setStatus('Unable to save this analysis. Try again.') }
    finally { setBusy(false) }
  }

  return (
    <section className="analyze-cv-card analysis-next">
      <h2>What’s Next?</h2>
      <div className="analysis-action-buttons">
        {!historical && <>
          <button type="button" className="analyze-cv-button analysis-use-suggestion" disabled={!actions?.openCopy}
            onClick={event => { focus.current = event.currentTarget; setDialog('copy') }}>Improve My CV</button>
          <button type="button" className="analyze-cv-button" disabled={!actions?.saveAnalysis || busy}
            onClick={event => { focus.current = event.currentTarget; if (result.status === 'partial') setDialog('partial'); else save() }}>Save Analysis</button>
        </>}
        <button type="button" className="analyze-cv-button" onClick={event => actions.openLibrary('analyses', event.currentTarget)}>Saved Analyses</button>
        <button type="button" className="analyze-cv-button" onClick={event => actions.openLibrary('suggestions', event.currentTarget)}>Saved Suggestions</button>
        <button type="button" className="analyze-cv-button" onClick={event => actions.openAgain(result, event.currentTarget)}>Analyze Again</button>
        <button type="button" className="analyze-cv-button" onClick={actions.back}>Back to CV Builder</button>
        <button type="button" className="analyze-cv-button" disabled={!actions.openOptimization || busy}
          onClick={async () => {
            setBusy(true)
            try { await actions.openOptimization() }
            catch { setStatus('The analyzed CV revision is unavailable.') }
            finally { setBusy(false) }
          }}>Open Optimize CV</button>
        <button type="button" className="analyze-cv-button" onClick={() => {
          try {
            printAnalysisReport(result)
            setStatus('Report opened. Choose Print / Save as PDF.')
          } catch {
            setStatus('Unable to open report. Allow pop-ups and try again.')
          }
        }}>Download Report (PDF)</button>
      </div>
      {actions.simulated && <p>Simulated saves stay in memory while this Analyze CV view is open.</p>}
      {!historical && !actions.saveAnalysis && <p>Saving a report requires an authoritative analysis.</p>}
      {!historical && !actions.openCopy && <p>{document.source === 'upload'
        ? 'Uploaded files cannot be edited here. Review and copy suggestions to update your document manually.'
        : 'An editable copy requires an authorized saved CV and its verified analyzed revision.'}</p>}
      <p role="status">{status}</p>
      {dialog === 'copy' && <CopyDialog document={document} count={workingCopy?.applied.size ?? 0} onClose={close}
        onCopy={async title => { await actions.openCopy(title, workingCopy); close() }} />}
      {dialog === 'partial' && <CVDialog label="Save partial analysis" onClose={close} canClose={!busy} className="analysis-action-dialog">
        <h2>Save partial analysis?</h2><p>The saved report will be labeled partial. Unavailable evaluations will stay unavailable.</p>
        <div className="analysis-action-buttons">
          <button className="analyze-cv-button" type="button" disabled={busy} onClick={save}>Save partial analysis</button>
          <button className="analyze-cv-button" type="button" disabled={busy} onClick={close}>Cancel</button>
        </div>
        <p role="status">{status}</p>
      </CVDialog>}
    </section>
  )
}
