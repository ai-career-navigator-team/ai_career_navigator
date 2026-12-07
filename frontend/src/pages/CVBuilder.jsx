import { lazy, Suspense, useEffect, useEffectEvent, useRef, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { useUser } from '../context/UserContext'
import { useNotifications } from '../context/useNotifications'
import { analysisRepository } from '../components/cv-builder/analyze-cv/actions/analysisRepository'
import { getCVNotificationTarget, resolveCVNotificationTarget, unavailableNotificationMessage } from '../components/cv-builder/cvNotificationNavigation'
import { isCVWorkspaceActive } from '../services/cvWorkspace'
import { createCVNotification } from '../components/cv-builder/cvNotificationEvents'
import CVBuilderHeader from '../components/cv-builder/CVBuilderHeader'
import CVBuilderActions from '../components/cv-builder/CVBuilderActions'
import RecentCVs from '../components/cv-builder/RecentCVs'
import MyCVs from '../components/cv-builder/my-cvs/MyCVs'
import CVManagementDialog from '../components/cv-builder/my-cvs/CVManagementDialog'
import CVViewer from '../components/cv-builder/my-cvs/CVViewer'
import AnalyzeCV from '../components/cv-builder/analyze-cv/AnalyzeCV'
import OptimizationSettings from '../components/cv-builder/optimization/OptimizationSettings'
import { defaults as optimizationDefaults } from '../components/cv-builder/optimization/settingsOptions'
import OptimizeCVSelection from '../components/cv-builder/OptimizeCVSelection'
import OptimizeCV from '../components/cv-builder/OptimizeCV'
import CreateCV from '../components/cv-builder/create-cv/CreateCV'
import DOCXExportDialog from '../components/cv-builder/create-cv/studio/export/DOCXExportDialog'
import SavedCVExport from '../components/cv-builder/create-cv/studio/export/SavedCVExport'
import { getSavedDocument } from '../components/cv-builder/create-cv/studio/preview/savedDocument'
import { cvRepository } from '../services/cvRepository'
import '../styles/cv-builder.css'
import '../styles/my-cvs.css'

const OptimizationResultsPreview = import.meta.env.DEV
  ? lazy(() => import('../components/cv-builder/optimization/OptimizationResultsPreview'))
  : null

function CVBuilderWorkspace({ profile, workspaceId }) {
  const { publish, markAsRead, notifications } = useNotifications()
  const location = useLocation()
  const navigationType = useNavigationType()
  const notificationRequest = location.state?.cvNotification
  const handledNotification = useRef(null)
  const workspace = useRef(null)
  const analysisView = useRef(null)
  const [initialReport, setInitialReport] = useState(null)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notificationEditKey, setNotificationEditKey] = useState(null)
  const [notificationError, setNotificationError] = useState('')
  const [cvs, setCVs] = useState([])
  const [activeView, setActiveView] = useState('home')
  const [dialog, setDialog] = useState(null)
  const [editing, setEditing] = useState(null)
  const [featureCV, setFeatureCV] = useState(null)
  const [optimizationSelection, setOptimizationSelection] = useState(null)
  const [optimizationSettings, setOptimizationSettings] = useState(optimizationDefaults)
  const optimizationSource = useRef(null)
  const [returnView, setReturnView] = useState('home')
  const [message, setMessage] = useState('')
  const [managementError, setManagementError] = useState('')
  const [loadState, setLoadState] = useState('loading')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const revision = useRef(0)
  const duplication = useRef(new Set())

  useEffect(() => {
    let mounted = true
    async function load() {
      try {
        let records
        let before
        do {
          before = revision.current
          records = await cvRepository.list(workspaceId)
        } while (mounted && before !== revision.current)
        if (mounted) {
          setCVs(records)
          setLoadState('ready')
        }
      } catch {
        if (mounted) setLoadState('error')
      }
    }
    load()
    return () => { mounted = false }
  }, [loadAttempt, workspaceId])

  const finishNotificationOpen = useEffectEvent((record, target, request, navigationKey) => {
    const item = notifications.find(entry => entry.id === request.notificationId && entry.type === request.type)
    const destination = getCVNotificationTarget(item)
    if (!destination || destination.kind !== target.kind || destination.id !== target.id) return

    if (!record || (target.kind === 'analysis-result' && !analysisView.current?.openCurrent(target.id))) {
      setNotificationError(unavailableNotificationMessage(target))
      setNotificationsOpen(true)
      return
    }

    setNotificationError('')
    setMessage('')
    if (target.kind === 'saved-analysis') {
      setDialog(null)
      if (analysisView.current) analysisView.current.openSaved(record)
      else {
        setInitialReport(record)
        setFeatureCV(null)
        setReturnView('home')
        setActiveView('analyze')
      }
    } else if (target.kind === 'cv') {
      if (record.status === 'draft') openEditor(record, 'my-cvs', navigationKey)
      else {
        setActiveView('my-cvs')
        setDialog({ record, action: 'view', fromNotification: true })
        window.scrollTo(0, 0)
      }
    }

    markAsRead(request.notificationId)
    setNotificationsOpen(false)
  })

  useEffect(() => {
    // Only handle a fresh router navigation, never a reload or history replay.
    if (!notificationRequest || navigationType === 'POP' || handledNotification.current === location.key) return

    const target = getCVNotificationTarget(notificationRequest)
    if (!target || notificationRequest.workspaceId !== workspaceId || !isCVWorkspaceActive(workspaceId)) return

    let cancelled = false
    async function open() {
      let record
      try {
        record = await resolveCVNotificationTarget(target, workspaceId, {
          authorize: isCVWorkspaceActive, getCV: cvRepository.get, getAnalysis: analysisRepository.getAnalysis,
          getCurrent: id => analysisView.current?.getCurrent(id)
        })
      } catch {
        record = null
      }

      if (cancelled || !isCVWorkspaceActive(workspaceId)) return
      handledNotification.current = location.key
      finishNotificationOpen(record, target, notificationRequest, location.key)
    }
    open()
    return () => { cancelled = true }
  }, [location.key, navigationType, notificationRequest, workspaceId])

  useEffect(() => {
    if (notificationEditKey && activeView === 'create') {
      workspace.current?.querySelector('.create-cv-breadcrumb-button')?.focus()
    }
  }, [activeView, notificationEditKey])

  function upsert(saved) {
    revision.current++
    setCVs(previous => [saved, ...previous.filter(cv => cv.id !== saved.id)])
  }

  function openEditor(record = null, backTo = activeView, editorKey = null) {
    setDialog(null)
    setReturnView(backTo)
    setEditing(record)
    setNotificationEditKey(editorKey)
    setNotificationError('')
    setMessage('')
    setActiveView('create')
    window.scrollTo(0, 0)
  }

  function closeViewer() {
    setDialog(null)
    if (dialog?.fromNotification) {
      requestAnimationFrame(() => {
        workspace.current?.parentElement.querySelector('.notification-bell-trigger')?.focus()
      })
    }
  }

  async function saveCV(record) {
    const saved = await cvRepository.save(workspaceId, record, Boolean(editing))
    upsert(saved)
    const wasComplete = editing && editing.status !== 'draft'
    const type = saved.status === 'draft' ? 'cv.draftSaved' : wasComplete ? 'cv.updated' : 'cv.created'
    publish(createCVNotification(type, saved.id))
    setActiveView('my-cvs')
    window.scrollTo(0, 0)
  }

  async function manage(action, id, name) {
    if (action === 'delete') {
      await cvRepository.remove(workspaceId, id)
      revision.current++
      setCVs(previous => previous.filter(cv => cv.id !== id))
      publish(createCVNotification('cv.deleted'))
    } else {
      const saved = await cvRepository.rename(workspaceId, id, name)
      upsert(saved)
      publish(createCVNotification('cv.renamed', saved.id))
    }
  }

  async function duplicate(record) {
    if (duplication.current.has(record.id)) return
    duplication.current.add(record.id)
    setManagementError('')
    setMessage('')
    try {
      const saved = await cvRepository.duplicate(workspaceId, record.id)
      upsert(saved)
      publish(createCVNotification('cv.duplicated', saved.id))
    } catch (failure) {
      setManagementError(failure?.message || 'The CV could not be duplicated. Please try again.')
    } finally {
      duplication.current.delete(record.id)
    }
  }

  function openFeature(action, record = null) {
    setInitialReport(null)
    setFeatureCV(record)
    if (action === 'optimize' && record) setOptimizationSelection({ source: 'saved', record })
    setReturnView(activeView)
    setActiveView(action)
  }

  async function openManualOptimization(record) {
    if (!record?.id || !record.data) return
    if (duplication.current.has(record.id)) return

    if (!window.confirm(
      'Create an independent CV copy for manual optimization? Your original CV will remain unchanged.'
    )) return

    duplication.current.add(record.id)
    setManagementError('')

    try {
      const source = await cvRepository.get(workspaceId, record.id)
      if (!source?.data || !isCVWorkspaceActive(workspaceId)) {
        throw new Error('Source CV unavailable.')
      }

      const now = new Date().toISOString()
      const copy = {
        ...structuredClone(source),
        id: crypto.randomUUID(),
        title: `${source.title} — Optimized Copy`,
        createdAt: now,
        updatedAt: now,
        optimization: {
          schemaVersion: 1,
          sourceId: source.id,
          sourceTitle: source.title,
          sourceRevision: source.updatedAt ?? source.createdAt,
          createdAt: now,
          method: 'manual',
        },
      }

      const saved = await cvRepository.saveAnalysisCopy(
        workspaceId,
        source.id,
        source.updatedAt ?? source.createdAt,
        copy,
      )
      if (!isCVWorkspaceActive(workspaceId)) return
      upsert(saved)
      publish(createCVNotification('cv.duplicated', saved.id))
      openEditor(saved, 'my-cvs')
    } catch {
      setManagementError('The CV copy could not be created. Please try again.')
    } finally {
      duplication.current.delete(record.id)
    }
  }

  function openOptimizationSettings(selection) {
    const source = selection.source === 'saved' ? selection.record.id : selection.file
    if (source !== optimizationSource.current) {
      optimizationSource.current = source
      setOptimizationSettings(previous => ({ ...previous, sections: null }))
    }
    setOptimizationSelection(selection)
    setActiveView('optimize-settings')
  }

  const cardActions = {
    onEdit: id => {
      const record = cvs.find(cv => cv.id === id)
      if (record) openEditor(record)
    },
    onDownload: (id, format = 'pdf') => {
      const record = cvs.find(cv => cv.id === id)
      if (record?.data) setDialog({ record, action: format })
      else setMessage('This record has no CV content to export.')
    },
    onAction: (id, action) => {
      const record = cvs.find(cv => cv.id === id)
      if (!record) return
      if (action === 'analyze' || action === 'optimize') openFeature(action, record)
      else if (action === 'duplicate') duplicate(record)
      else if (action === 'view' && !record.data) setMessage('This record has no stored CV content to view.')
      else setDialog({ record, action })
    }
  }

  return (
    <div className={activeView === 'my-cvs' ? 'cv-builder-page cv-builder-library' : 'cv-builder-page'}>
      <CVBuilderHeader isHome={activeView === 'home'} notificationsOpen={notificationsOpen}
        onNotificationsOpenChange={setNotificationsOpen} />
      <main ref={workspace} className="cv-builder-workspace">
        {notificationError && <p role="status" className="cv-builder-feedback">{notificationError}</p>}
        {activeView !== 'create' && (
          <>
            {message && <p className="cv-builder-feedback" role="status">{message}</p>}
            {managementError && <p className="cv-builder-feedback" role="alert">{managementError}</p>}
            {loadState === 'loading' && <p role="status">Loading saved CVs…</p>}
            {loadState === 'error' && (
              <div className="cv-builder-feedback">
                <p role="alert">{workspaceId ? 'Saved CVs could not be loaded from this browser.' : 'This browser could not open a private local CV workspace.'}</p>
                {workspaceId && <button type="button" className="cv-builder-back-button" onClick={() => {
                  setLoadState('loading')
                  setLoadAttempt(attempt => attempt + 1)
                }}>Retry</button>}
              </div>
            )}
          </>
        )}
        {activeView === 'home' && (
          <>
            <CVBuilderActions onActionSelect={action => {
              if (action === 'create') openEditor()
              else if (action === 'my-cvs') setActiveView(action)
              else openFeature(action)
            }} />
            <RecentCVs cvs={cvs} onViewAll={() => setActiveView('my-cvs')} {...cardActions} />
          </>
        )}
        {activeView === 'create' && (
          <CreateCV key={notificationEditKey ?? editing?.id ?? 'new'} profile={profile} record={editing}
            onBack={() => setActiveView(returnView)} onSave={saveCV} />
        )}
        {activeView === 'my-cvs' && (
          <MyCVs cvs={cvs} loading={loadState !== 'ready'} onBack={() => setActiveView('home')}
            onCreate={() => openEditor()} {...cardActions} />
        )}
        {activeView === 'analyze' && (
          <AnalyzeCV onOptimize={record => {
              openFeature('optimize', record)
              setReturnView('home')
            }} notificationView={analysisView} initialReport={initialReport} profile={profile}
            onCopySaved={record => {
              upsert(record)
              const type = record.status === 'draft' ? 'cv.draftSaved' : 'cv.created'
              publish({ ...createCVNotification(type, record.id), eventId: type + ':analysis-copy:' + record.id })
            }} savedCVId={featureCV?.id} onBack={() => setActiveView(returnView)}
            onHome={() => setActiveView('home')} onCreate={() => openEditor(null, returnView)} />
        )}
        {activeView === 'optimize' && (
          <section className="optimize-cv optimize-cv-panel">
            <h2>Optimization History</h2>
            <p>Manage independent CV versions created through manual optimization.</p>

            {cvs.filter(cv => cv.optimization?.method === 'manual').length === 0 ? (
              <p>No optimization versions yet.</p>
            ) : (
              cvs.filter(cv => cv.optimization?.method === 'manual')
                .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
                .map(cv => (
                  <article className="optimize-comparison-content" key={cv.id}>
                    <h3>{cv.title}</h3>
                    <p>Original: {cv.optimization.sourceTitle}</p>
                    <p>Created: {new Date(cv.optimization.createdAt).toLocaleString()}</p>
                    <p>Manual optimization</p>
                    <div className="optimize-cv-actions">
                      <button type="button" onClick={() => cardActions.onAction(cv.id, 'view')}>
                        View
                      </button>
                      <button type="button" onClick={() => cardActions.onEdit(cv.id)}>
                        Edit
                      </button>
                      <button type="button" onClick={() => cardActions.onDownload(cv.id, 'pdf')}>
                        PDF
                      </button>
                      <button type="button" onClick={() => cardActions.onDownload(cv.id, 'docx')}>
                        DOCX
                      </button>
                      <button type="button" onClick={() => cardActions.onAction(cv.id, 'delete')}>
                        Delete Version
                      </button>
                    </div>
                  </article>
                ))
            )}
          </section>
        )}
        {activeView === 'optimize' && (
          <OptimizeCV selectedCV={optimizationSelection?.record} onBack={() => setActiveView(returnView)}
            onStart={() => setActiveView('optimize-selection')} />
        )}
        {activeView === 'optimize-selection' && (
          <OptimizeCVSelection selection={optimizationSelection} workspaceId={workspaceId} onSelectionChange={setOptimizationSelection}
            onContinue={openOptimizationSettings} onBack={() => setActiveView('optimize')} />
        )}
        {activeView === 'optimize-settings' &&
          optimizationSelection?.source === 'saved' &&
          optimizationSelection.record?.data && (
            <section className="optimize-cv optimize-cv-panel">
              <h2>Manual Optimization</h2>
              <p>
                Create an independent copy of your saved CV.
                Edit its content, preview the document and export it
                without changing the original.
              </p>
              <div className="optimize-cv-actions">
                <button type="button"
                  onClick={() => openManualOptimization(optimizationSelection.record)}>
                  Create Editable Copy
                </button>
              </div>
              <p>Manual editing does not generate AI recommendations.</p>
            </section>
          )}
        {activeView === 'optimize-settings' && optimizationSelection && (
          <OptimizationSettings selection={optimizationSelection} settings={optimizationSettings}
            onChange={setOptimizationSettings} onBack={() => setActiveView('optimize-selection')} />
        )}
        {dialog?.action === 'pdf' && <SavedCVExport record={dialog.record} onClose={() => setDialog(null)} />}
        {dialog?.action === 'docx' && (
          <DOCXExportDialog title={dialog.record.title} cvData={getSavedDocument(dialog.record).cvData} onClose={() => setDialog(null)} />
        )}
        {dialog?.action === 'view' && <CVViewer cv={dialog.record} onClose={closeViewer} onEdit={openEditor} />}
        {['rename', 'delete'].includes(dialog?.action) && (
          <CVManagementDialog cv={dialog.record} action={dialog.action} onClose={() => setDialog(null)} onConfirm={manage} />
        )}
      </main>
    </div>
  )
}

export default function CVBuilder() {
  const { profile, cvWorkspace } = useUser()
  const location = useLocation()

  if (
    import.meta.env.DEV &&
    OptimizationResultsPreview &&
    new URLSearchParams(location.search).get('optimization-preview') === 'demo'
  ) {
    return (
      <Suspense fallback={<p role="status">Loading development preview...</p>}>
        <OptimizationResultsPreview />
      </Suspense>
    )
  }

  return <CVBuilderWorkspace key={cvWorkspace ?? 'unavailable'} workspaceId={cvWorkspace} profile={profile} />
}
