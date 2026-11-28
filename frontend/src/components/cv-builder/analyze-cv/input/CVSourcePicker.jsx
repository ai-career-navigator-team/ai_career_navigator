import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { FolderOpen } from 'lucide-react'
import { useUser } from '../../../../context/UserContext'
import { cvRepository } from '../../../../services/cvRepository'
import { isCVWorkspaceActive } from '../../../../services/cvWorkspace'
import CVViewer from '../../my-cvs/CVViewer'
import { isEligibleSavedCV } from '../utils/analysisSnapshot'
import { unavailableSavedCV } from '../utils/savedCVDetails'
import SavedCVPicker from './SavedCVPicker'
import ChangeCVDialog from './ChangeCVDialog'
import CVUpload from './CVUpload'
import SelectedCVPreview from './SelectedCVPreview'
import UploadedCVViewer from './UploadedCVViewer'
import { cvFileAccept, cvFileErrors, validateCVFile } from './cvFileValidation'

export default function CVSourcePicker({ savedCVId, onCreate, onStatusChange, selection, onSelectionChange: setSelection, sourceActions }) {
  const { cvWorkspace: workspaceId } = useUser()
  const [picker, setPicker] = useState(null)
  const [savedPreview, setSavedPreview] = useState(null)
  const pickerTrigger = useRef(null)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(Boolean(savedCVId))
  const [checkingSaved, setCheckingSaved] = useState(false)
  const [documentInvalid, setDocumentInvalid] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [previewUrl, setPreviewUrl] = useState(null)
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

  useEffect(() => () => { request.current++ }, [])
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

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
        if (isEligibleSavedCV(record)) setSelection({ source: 'saved', record })
        else {
          setDocumentInvalid(true)
          setError(unavailableSavedCV)
        }
      } catch {
        if (current === request.current) {
          setDocumentInvalid(true)
          setError(unavailableSavedCV)
        }
      } finally {
        if (current === request.current) setChecking(false)
      }
    }
    loadOrigin()
  }, [savedCVId, setSelection, workspaceId])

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
    setPreviewUrl(null)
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
    setPreviewUrl(null)
    setSelection({ source: 'upload', file, format: result.format })
  }

  function removeSelection() {
    request.current++
    restoreBrowse.current = true
    setChecking(false)
    setDocumentInvalid(false)
    setError('')
    setPreviewUrl(null)
    setSavedPreview(null)
    setSelection(null)
  }

  async function openPreview() {
    if (selection.source === 'saved') {
      const current = ++request.current
      setChecking(true)
      setError('')
      try {
        const record = await cvRepository.get(workspaceId, selection.record.id)
        if (current !== request.current || !isCVWorkspaceActive(workspaceId)) return
        if (isEligibleSavedCV(record)) {
          setDocumentInvalid(false)
          setSavedPreview(record)
        } else {
          setDocumentInvalid(true)
          setError(unavailableSavedCV)
        }
      } catch {
        if (current === request.current) {
          setDocumentInvalid(true)
          setError(unavailableSavedCV)
        }
      } finally {
        if (current === request.current) setChecking(false)
      }
      return
    }

    try {
      setPreviewUrl(URL.createObjectURL(new Blob([selection.file], { type: 'application/pdf' })))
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
    <section className="analyze-cv-section" aria-labelledby="analyze-cv-sources">
      <h2 id="analyze-cv-sources">01. Select Your CV</h2>
      <input ref={fileInput} type="file" hidden accept={cvFileAccept} onChange={event => {
        const files = Array.from(event.currentTarget.files)
        event.currentTarget.value = ''
        chooseFiles(files)
      }} />
      {selection ? (
        <SelectedCVPreview selection={selection} heading={selectedHeading} previewButton={previewButton}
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
            <p className="analyze-cv-support">Completed CVs</p>
          </article>
        </div>
      )}
      <p className="analyze-cv-upload-status" role="status">{checking ? 'Checking your CV…' : ''}</p>
      <p className="analyze-cv-upload-error" role="alert">{error}</p>
      {picker === 'saved' && (
        <SavedCVPicker workspaceId={workspaceId} initialId={selection?.record?.id} onSelect={confirmSaved}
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
      {previewUrl && (
        <UploadedCVViewer fileName={selection.file.name} url={previewUrl} onClose={() => {
          setPreviewUrl(null)
          previewButton.current?.focus()
        }} />
      )}
    </section>
  )
}
