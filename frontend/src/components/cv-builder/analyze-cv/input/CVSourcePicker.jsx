import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { FolderOpen } from 'lucide-react'
import { useUser } from '../../../../context/UserContext'
import { cvRepository } from '../../../../services/cvRepository'
import { isCVWorkspaceActive } from '../../../../services/cvWorkspace'
import CVViewer from '../../my-cvs/CVViewer'
import { resolveAnalyzedSavedCV } from '../utils/validateAnalysisSource'
import { isEligibleSavedCV } from '../utils/analysisSnapshot'
import { isSelectableOptimizationCV, unavailableSavedCV } from '../utils/savedCVDetails'
import SavedCVPicker from './SavedCVPicker'
import ChangeCVDialog from './ChangeCVDialog'
import CVUpload from './CVUpload'
import SelectedCVPreview from './SelectedCVPreview'
import { createPDFPreview } from './pdfPreview.js'
import DocxTextPreview from './DocxTextPreview'
import UploadedCVViewer from './UploadedCVViewer'
import { cvFileAccept, cvFileErrors, validateCVFile } from './cvFileValidation'

export default function CVSourcePicker({ savedCVId, onCreate, onStatusChange, selection, onSelectionChange: setSelection, sourceActions, optimization = false }) {
  const { cvWorkspace: workspaceId } = useUser()
  const [picker, setPicker] = useState(null)
  const [savedPreview, setSavedPreview] = useState(null)
  const [docxPreview, setDocxPreview] = useState(null)
  const isEligible = optimization ? isSelectableOptimizationCV : isEligibleSavedCV
  const unavailable = optimization ? 'This saved CV is no longer available. Choose another CV or upload a document.' : unavailableSavedCV
  const pickerTrigger = useRef(null)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(Boolean(savedCVId))
  const [checkingSaved, setCheckingSaved] = useState(false)
  const [documentInvalid, setDocumentInvalid] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [previewUrl, setPreviewUrl] = useState(null)
  const uploadPreview = useRef(null)
  const fileInput = useRef(null)
  const browseButton = useRef(null)
  const selectedHeading = useRef(null)
  const previewButton = useRef(null)
  const restoreBrowse = useRef(false)
  const request = useRef(0)
  const dragDepth = useRef(0)
  const status = checking || checkingSaved ? 'pending'
    : documentInvalid ? 'invalid' : selection ? 'valid' : 'missing'

  useEffect(() => { onStatusChange(status) }, [onStatusChange, status])

  useEffect(() => () => {
    request.current++
    uploadPreview.current?.close()
  }, [])

  function closeUploadPreview() {
    uploadPreview.current?.close()
    uploadPreview.current = null
    setPreviewUrl(null)
  }

  useEffect(() => {
    if (selection) selectedHeading.current?.focus()
    else if (restoreBrowse.current) {
      restoreBrowse.current = false
      browseButton.current?.focus()
    }
  }, [selection])

  useEffect(() => {
    if (!savedCVId) return

    const current = ++request.current
    async function loadOrigin() {
      try {
        const record = await cvRepository.get(workspaceId, savedCVId)
        if (current !== request.current || !isCVWorkspaceActive(workspaceId)) return
        if (isEligible(record)) setSelection({ source: 'saved', record })
        else {
          setDocumentInvalid(true)
          if (optimization) setSelection(null)
          setError(unavailable)
        }
      } catch {
        if (current === request.current) {
          setDocumentInvalid(true)
          if (optimization) setSelection(null)
          setError(unavailable)
        }
      } finally {
        if (current === request.current) setChecking(false)
      }
    }
    loadOrigin()
  }, [savedCVId, setSelection, workspaceId, isEligible, optimization, unavailable])

  function openPicker(mode, button) {
    request.current++
    setChecking(false)
    pickerTrigger.current = button
    setPicker(mode)
  }

  function closePicker() {
    setPicker(null)
    setCheckingSaved(false)
    requestAnimationFrame(() => pickerTrigger.current?.focus())
  }

  function confirmSaved(record) {
    request.current++
    setError('')
    setChecking(false)
    setCheckingSaved(false)
    setDocumentInvalid(false)
    closeUploadPreview()
    setSavedPreview(null)
    setSelection({ source: 'saved', record })
    setPicker(null)
  }

  function uploadFromPicker(event) {
    event.currentTarget.closest('dialog').close()
    closePicker()
    browse()
  }

  async function chooseFiles(files) {
    if (!files.length) return
    if (optimization && !isCVWorkspaceActive(workspaceId)) {
      setError('Your CV workspace is unavailable. Reopen CV Builder to select a document.')
      return
    }
    const current = ++request.current
    setError('')
    if (files.length > 1) {
      setChecking(false)
      if (!selection) setDocumentInvalid(true)
      setError(cvFileErrors.multiple)
      return
    }

    setChecking(true)
    const file = files[0]
    const result = await validateCVFile(file)
    if (current !== request.current || (workspaceId && !isCVWorkspaceActive(workspaceId))) return

    setChecking(false)
    if (result.error) {
      if (!selection) setDocumentInvalid(true)
      setError(result.error)
      return
    }
    setError('')
    setDocumentInvalid(false)
    closeUploadPreview()
    setSelection({ source: 'upload', file, format: result.format })
  }

  function removeSelection() {
    request.current++
    restoreBrowse.current = true
    setChecking(false)
    setDocumentInvalid(false)
    setError('')
    closeUploadPreview()
    setSavedPreview(null)
    setSelection(null)
  }

  async function openPreview() {
    if (!selection || uploadPreview.current || (workspaceId && !isCVWorkspaceActive(workspaceId))) return
    if (selection.source === 'saved') {
      const current = ++request.current
      setChecking(true)
      setError('')
      try {
        const resolved = optimization
          ? { record: await cvRepository.get(workspaceId, selection.record.id) }
          : await resolveAnalyzedSavedCV(selection.record, workspaceId)
        const { record, error: failure } = resolved
        if (current !== request.current || !isCVWorkspaceActive(workspaceId)) return
        if (record && (!optimization || isEligible(record))) {
          if (optimization) setSelection({ source: 'saved', record })
          setDocumentInvalid(false)
          setSavedPreview(record)
        } else {
          setDocumentInvalid(true)
          if (optimization) setSelection(null)
          setError(failure === 'changed' ? 'This CV has changed. Select the current saved version to preview it.' : unavailable)
        }
      } catch {
        if (current === request.current) {
          setDocumentInvalid(true)
          if (optimization) setSelection(null)
          setError(unavailable)
        }
      } finally {
        if (current === request.current) setChecking(false)
      }
      return
    }

    if (optimization && selection.format === 'docx') {
      setDocxPreview(selection.file)
      return
    }
    try {
      const preview = createPDFPreview(selection.file)
      uploadPreview.current = preview
      setPreviewUrl(preview.url)
    } catch {
      setError(cvFileErrors.preview)
    }
  }

  function browse() {
    fileInput.current?.click()
  }

  useImperativeHandle(sourceActions, () => ({
    browse,
    reset: next => {
      removeSelection()
      if (next?.source === 'saved') confirmSaved(next.record)
      else if (next) setSelection(next)
    },
    selectSaved: () => openPicker('saved', browseButton.current ?? selectedHeading.current),
    invalidate: () => setDocumentInvalid(true)
  }))

  const dropProps = {
    onDragEnter(event) {
      if (!event.dataTransfer.types.includes('Files')) return
      event.preventDefault()
      dragDepth.current++
      setDragging(true)
    },
    onDragOver(event) {
      if (!event.dataTransfer.types.includes('Files')) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
    },
    onDragLeave() {
      dragDepth.current = Math.max(0, dragDepth.current - 1)
      if (dragDepth.current === 0) setDragging(false)
    },
    onDrop(event) {
      if (!event.dataTransfer.types.includes('Files')) return
      event.preventDefault()
      dragDepth.current = 0
      setDragging(false)
      chooseFiles(Array.from(event.dataTransfer.files))
    }
  }

  return (
    <section className="analyze-cv-section" aria-labelledby={optimization ? "optimize-selection-title" : "analyze-cv-sources"}>
      {!optimization && <h2 id="analyze-cv-sources">01. Select Your CV</h2>}
      <input ref={fileInput} type="file" hidden accept={cvFileAccept} onChange={event => {
        const files = Array.from(event.currentTarget.files)
        event.currentTarget.value = ''
        chooseFiles(files)
      }} />
      {selection ? (
        <SelectedCVPreview optimization={optimization} selection={selection} heading={selectedHeading} previewButton={previewButton}
          onPreview={openPreview} onChange={event => openPicker('change', event.currentTarget)} onRemove={removeSelection} dropProps={dropProps} dragging={dragging} />
      ) : (
        <div className="analyze-cv-source-grid">
          <CVUpload browseRef={browseButton} onBrowse={browse} dropProps={dropProps} dragging={dragging} />
          <article className="analyze-cv-card analyze-cv-source">
            <span className="analyze-cv-icon"><FolderOpen size={23} aria-hidden="true" /></span>
            <h3>My CVs</h3>
            <p>Choose one of your saved CVs.</p>
            <button type="button" className="analyze-cv-button" aria-haspopup="dialog"
              onClick={event => openPicker('saved', event.currentTarget)}>Select CV</button>
            {!optimization && <p className="analyze-cv-support">Completed CVs</p>}
          </article>
        </div>
      )}
      <p className="analyze-cv-upload-status" role="status">{checking ? 'Checking your CV…' : ''}</p>
      <p className="analyze-cv-upload-error" role="alert">{error}</p>
      {picker === 'saved' && (
        <SavedCVPicker optimization={optimization} workspaceId={workspaceId} initialId={selection?.record?.id} onSelect={confirmSaved}
          onClose={closePicker} onCreate={onCreate} onUpload={uploadFromPicker}
          onCheckingChange={setCheckingSaved} onUnavailable={id => {
            if (!selection || selection.record?.id === id) setDocumentInvalid(true)
          }} />
      )}
      {picker === 'change' && (
        <ChangeCVDialog onUpload={uploadFromPicker} onSaved={() => setPicker('saved')} onClose={closePicker} />
      )}
      {savedPreview && <CVViewer cv={savedPreview} onClose={() => {
        setSavedPreview(null)
        requestAnimationFrame(() => previewButton.current?.focus())
      }} />}
      {docxPreview && <DocxTextPreview file={docxPreview} onClose={() => {
        setDocxPreview(null)
        requestAnimationFrame(() => previewButton.current?.focus())
      }} />}
      {previewUrl && (
        <UploadedCVViewer fileName={selection.file.name} url={previewUrl} onClose={() => {
          closeUploadPreview()
          previewButton.current?.focus()
        }} />
      )}
    </section>
  )
}
