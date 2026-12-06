import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { Download } from 'lucide-react'
import AssessmentResultsReport from './AssessmentResultsReport'
import reportStyles from './assessment-results-report.css?inline'

export default function AssessmentResultsDownload({ viewModel, canExport, verifyExport }) {
  const [report, setReport] = useState(null)
  const [message, setMessage] = useState('')
  const currentPrint = useRef(null)
  if (report && report.viewModel !== viewModel) setReport(null)

  useLayoutEffect(() => () => currentPrint.current?.dispose(), [viewModel, canExport, verifyExport])

  async function download() {
    currentPrint.current?.dispose()
    setReport(null)
    if (!canExport?.()) {
      setMessage('This assessment is no longer available to print.')
      return
    }

    setMessage('')
    const printWindow = window.open('', '_blank')
    if (!printWindow) {
      setMessage('Allow pop-ups for this site, then try Download Results again.')
      return
    }

    function dispose(closeWindow = true) {
      printWindow.removeEventListener('beforeprint', beforePrint)
      printWindow.removeEventListener('afterprint', finish)
      printWindow.removeEventListener('pagehide', leave)
      if (currentPrint.current?.dispose === dispose) currentPrint.current = null
      if (closeWindow && !printWindow.closed) printWindow.close()
    }

    function finish() {
      dispose()
      setReport(null)
    }

    function leave() {
      dispose(false)
      setReport(null)
    }

    function beforePrint() {
      if (!canExport()) {
        printWindow.document.body.hidden = true
        finish()
      }
    }

    currentPrint.current = { dispose }
    try {
      // Open the window while the click is trusted, then verify the source before exposing report content.
      if (verifyExport) {
        const allowed = await verifyExport()
        if (currentPrint.current?.dispose !== dispose) return
        if (!allowed || printWindow.closed || !canExport()) {
          finish()
          setMessage('This assessment is no longer available to print.')
          return
        }
      }
      const doc = printWindow.document
      printWindow.opener = null
      doc.documentElement.lang = 'en'
      doc.title = 'AI Career - Assessment Results'
      const style = doc.createElement('style')
      style.textContent = reportStyles
      doc.head.append(style)

      // Commit the report during the click so native printing sees the populated document.
      flushSync(() => setReport({ container: doc.body, viewModel }))
      if (printWindow.closed || !canExport()) {
        finish()
        setMessage('This assessment is no longer available to print.')
        return
      }
      printWindow.addEventListener('beforeprint', beforePrint)
      printWindow.addEventListener('afterprint', finish)
      printWindow.addEventListener('pagehide', leave)
      printWindow.focus()
      printWindow.print()
    } catch {
      if (currentPrint.current?.dispose === dispose) {
        finish()
        setMessage('The report could not be opened for printing. Please try again.')
      }
    }
  }

  return (
    <>
      <button className="career-test-completion-button" type="button" onClick={download} disabled={!canExport?.()}>
        <Download size={16} aria-hidden="true" /> Download Results
      </button>
      {message && <p className="career-test-results-action-status" role="status">{message}</p>}
      {report && report.viewModel === viewModel && createPortal(<AssessmentResultsReport viewModel={viewModel} />, report.container)}
    </>
  )
}
