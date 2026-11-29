import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FileText } from 'lucide-react'
import { isCVWorkspaceActive } from '../../../../services/cvWorkspace'
import CVViewer from '../../my-cvs/CVViewer'
import { createPDFPreview } from '../input/pdfPreview.js'
import UploadedCVViewer from '../input/UploadedCVViewer'
import { getAnalysisMarket } from '../input/analysisMarketCatalog'
import { getIndustry, getSpecializations, specialIndustries } from '../input/industryCatalog'
import { analysisCareerLevels } from '../utils/analysisSettingsValidation'
import { resolveAnalyzedSavedCV, resolveHistoricalSource } from '../utils/validateAnalysisSource'

const completionFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export default function AnalysisDocumentSummary({ context, completedAt, workspaceId, historical, simulated }) {
  const { document, settings, selection } = context
  const [preview, setPreview] = useState(null)
  const [previewStatus, setPreviewStatus] = useState('idle')
  const trigger = useRef(null)
  const pending = useRef(null)
  const uploadPreview = useRef(null)

  useEffect(() => () => {
    pending.current = null
    uploadPreview.current?.close()
  }, [])

  async function openPreview() {
    if (pending.current || uploadPreview.current || !isCVWorkspaceActive(workspaceId)) return
    const request = {}
    pending.current = request
    setPreviewStatus('checking')
    if (document.source === 'saved') {
      const record = historical ? await resolveHistoricalSource(document, workspaceId) :
        (await resolveAnalyzedSavedCV(selection?.record, workspaceId)).record
      if (pending.current !== request || !isCVWorkspaceActive(workspaceId)) return
      if (record) setPreview({ record })
      setPreviewStatus(record ? 'idle' : 'unavailable')
    } else {
      try {
        uploadPreview.current = createPDFPreview(selection.file)
        setPreview({ url: uploadPreview.current.url })
        setPreviewStatus('idle')
      } catch {
        setPreviewStatus('unavailable')
      }
    }
    pending.current = null
  }

  function closePreview() {
    setPreview(null)
    uploadPreview.current?.close()
    uploadPreview.current = null
    requestAnimationFrame(() => trigger.current?.focus())
  }

  const canPreview = historical ? !simulated && document.source === 'saved' && Boolean(document.revision) :
    Boolean(selection) && (document.source === 'saved' || document.format === 'pdf')
  const fields = [
    ['Source', document.source === 'saved' ? 'My CVs' : 'Upload'],
    ['File type', document.format?.toUpperCase()],
    ['Analyzed revision', historical && document.source === 'saved' ? document.revision ?? 'Unavailable' : null],
    ['Completed', completedAt ? completionFormat.format(new Date(completedAt)) : null],
    ['Target Job Title', settings.jobTitle],
    ['Career Level', analysisCareerLevels.find(item => item.id === settings.careerLevel)?.label],
    ['Industry', settings.customIndustry || getIndustry(settings.industry)?.label ||
      specialIndustries.find(item => item.id === settings.industry)?.label],
    ['Specialization', settings.customSpecialization ||
      getSpecializations(settings.industry).find(item => item.id === settings.specialization)?.label],
    ['Target Country / Region', getAnalysisMarket(settings.targetMarket)?.label]
  ]

  return (
    <section className="analyze-cv-card analysis-results-document">
      <div className="analysis-result-heading">
        <FileText size={22} aria-hidden="true" />
        <div><h2>Analyzed Document</h2><p dir="auto">{document.name}</p></div>
        {canPreview && <button ref={trigger} type="button" className="analyze-cv-button" aria-haspopup="dialog"
          aria-disabled={previewStatus === 'checking'} onClick={openPreview}>Preview analyzed CV</button>}
      </div>
      <dl className="analysis-result-metadata">
        {fields.filter(([, value]) => value).map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd dir="auto">{value}</dd></div>
        ))}
      </dl>
      {previewStatus === 'checking' && <p role="status">Checking preview availability…</p>}
      {previewStatus === 'unavailable' && <p role="status">The analyzed document revision is no longer available to preview.</p>}
      {!canPreview && <p>{historical ? 'The original file or analyzed revision is unavailable for preview.' : 'DOCX preview is currently unavailable.'}</p>}
      {preview?.record && createPortal(<CVViewer cv={preview.record} onClose={closePreview} />, window.document.body)}
      {preview?.url && createPortal(
        <UploadedCVViewer fileName={document.name} url={preview.url} onClose={closePreview} />, window.document.body
      )}
    </section>
  )
}
