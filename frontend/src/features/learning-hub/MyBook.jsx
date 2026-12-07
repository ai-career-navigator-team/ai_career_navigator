import { useUser } from '../../context/UserContext'
import { isCVWorkspaceActive } from '../../services/cvWorkspace'
import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import LearningHubNavigation from './LearningHubNavigation'
import { deletePage, duplicatePage, moveQuickNote, renameNotebook, reorderPage } from './myBookActions'
import './learning-hub.css'
import './my-book.css'

const storageKey = 'ai-carrer:my-book:v1'

function readBook(workspaceId) {
  if (!isCVWorkspaceActive(workspaceId)) throw new Error('Inactive workspace')
  const raw = localStorage.getItem(storageKey + ':' + workspaceId)
  if (raw === null) return { notebooks: [], notes: [] }
  const book = JSON.parse(raw)
  if (!Array.isArray(book?.notebooks) || !Array.isArray(book.notes)) {
    throw new Error('Invalid notebook data')
  }
  return book
}

function loadBook(workspaceId) {
  try {
    return readBook(workspaceId)
  } catch {
    return null
  }
}

function newPage() {
  return { id: crypto.randomUUID(), title: 'Untitled page', text: '' }
}

export default function MyBook() {
  const { cvWorkspace } = useUser()
  if (!isCVWorkspaceActive(cvWorkspace)) {
    return <p role="alert">Workspace unavailable.</p>
  }
  return <MyBookWorkspace key={cvWorkspace} workspaceId={cvWorkspace} />
}

function MyBookWorkspace({ workspaceId }) {
  const deleteDialog = useRef(null)
  const newPageButton = useRef(null)
  const [deleteError, setDeleteError] = useState(false)
  const [book, setBook] = useState(() => loadBook(workspaceId))
  const [error, setError] = useState('')
  const [selection, setSelection] = useState({})
  const [drafts, setDrafts] = useState({})
  const [isRenaming, setIsRenaming] = useState(false)
  const [renameDraft, setRenameDraft] = useState('')
  const [movingNoteId, setMovingNoteId] = useState('')
  const [moveNotebookId, setMoveNotebookId] = useState('')
  const [params, setParams] = useSearchParams()
  const quickNoteOpen = params.has('quick-note')
  const notebook = book?.notebooks.find((item) => item.id === selection.notebook)
  const page = notebook?.pages.find((item) => item.id === selection.page) ?? notebook?.pages[0]
  const draft = drafts[page?.id]
  const visiblePage = draft ?? page
  const pageIndex = notebook?.pages.findIndex(item => item.id === page?.id)

  function save(change) {
    try {
      const next = change(readBook(workspaceId))
      localStorage.setItem(storageKey + ':' + workspaceId, JSON.stringify(next))
      setBook(next)
      setError('')
      return true
    } catch (error) {
      const detail = error instanceof Error ? ` ${error.message}` : ''
      setError(`Could not save on this device.${detail} Check browser storage and try again.`)
      return false
    }
  }

  function createNotebook(event) {
    event.preventDefault()
    const name = new FormData(event.currentTarget).get('name').trim()
    if (!name) return
    const item = { id: crypto.randomUUID(), name, pages: [newPage()] }
    if (save((current) => ({ ...current, notebooks: [...current.notebooks, item] }))) {
      event.currentTarget.reset()
      setSelection({ notebook: item.id, page: item.pages[0].id })
    }
  }

  function updateNotebook(change) {
    return save(current => {
      if (!current.notebooks.some(item => item.id === notebook.id)) {
        throw new Error('Notebook could not be found.')
      }
      return {
        ...current,
        notebooks: current.notebooks.map(item => item.id === notebook.id ? change(item) : item),
      }
    })
  }

  function addPage() {
    const item = newPage()
    if (updateNotebook((current) => ({ ...current, pages: [...current.pages, item] }))) {
      setSelection({ notebook: notebook.id, page: item.id })
    }
  }

  function savePage(value) {
    const saved = updateNotebook((current) => ({
      ...current,
      pages: current.pages.map((item) => item.id === value.id ? value : item),
    }))
    setDrafts((current) => ({ ...current, [value.id]: saved ? undefined : value }))
  }

  function copyPage() {
    const copyId = crypto.randomUUID()
    if (updateNotebook(current => duplicatePage(current, page.id, copyId, draft))) {
      setSelection({ notebook: notebook.id, page: copyId })
    }
  }

  function confirmDeletePage() {
    let nextPageId
    const saved = updateNotebook(current => {
      const result = deletePage(current, page.id)
      nextPageId = result.nextPageId
      return result.notebook
    })
    if (!saved) {
      setDeleteError(true)
      return
    }

    setDrafts(current => {
      const next = { ...current }
      delete next[page.id]
      return next
    })
    setSelection({ notebook: notebook.id, page: nextPageId })
    deleteDialog.current.close()
    if (!nextPageId) newPageButton.current.focus()
  }

  function saveNote(event) {
    event.preventDefault()
    const text = new FormData(event.currentTarget).get('note').trim()
    if (!text) return
    const note = { id: crypto.randomUUID(), text }
    if (save((current) => ({ ...current, notes: [note, ...current.notes] }))) {
      setParams({}, { replace: true })
    }
  }

  function startRename() {
    setRenameDraft(notebook.name)
    setError('')
    setIsRenaming(true)
  }

  function saveRename(event) {
    event.preventDefault()
    if (!renameDraft.trim()) {
      setError('Notebook name cannot be empty.')
      return
    }

    if (updateNotebook(current => renameNotebook(current, renameDraft))) {
      setIsRenaming(false)
    }
  }

  function startMoveNote(noteId) {
    setMovingNoteId(noteId)
    setMoveNotebookId(book.notebooks[0]?.id ?? '')
    setError('')
  }

  function cancelMoveNote() {
    setMovingNoteId('')
    setMoveNotebookId('')
    setError('')
  }

  function confirmMoveNote(event, noteId) {
    event.preventDefault()
    if (!moveNotebookId) {
      setError('Choose a destination notebook.')
      return
    }

    const pageId = crypto.randomUUID()
    if (save(current => moveQuickNote(current, noteId, moveNotebookId, pageId))) {
      setSelection({ notebook: moveNotebookId, page: pageId })
      setMovingNoteId('')
      setMoveNotebookId('')
    }
  }

  return (
    <div className="learning-hub my-book">
      <div className="my-book-navigation"><LearningHubNavigation /></div>
      <main className="learning-hub-content">
        <Link to="/learning-hub">← Learning Hub</Link>
        <h1>My Book</h1>
        <p>Notebooks and quick notes saved in this browser.</p>
        {error && <p role="alert">{error}</p>}
        {!book ? <p role="alert">My Book could not load its saved data on this device.</p> : (
          <>
            <section className="my-book-panel" aria-labelledby="my-book-inbox">
              <h2 id="my-book-inbox">Inbox</h2>
              {quickNoteOpen ? (
                <form className="my-book-form" onSubmit={saveNote}>
                  <label htmlFor="my-book-note">Quick Note</label>
                  <textarea id="my-book-note" name="note" required rows="4" />
                  <div className="learning-hub-actions">
                    <button className="learning-hub-blue">Save note</button>
                    <button type="button" className="learning-hub-purple" onClick={() => setParams({}, { replace: true })}>Cancel</button>
                  </div>
                </form>
              ) : <Link className="my-book-link" to="?quick-note=1">+ Quick Note</Link>}
              {book.notebooks.length === 0 && (
                <p className="my-book-no-destinations">
                  No notebooks yet. <a href="#my-book-notebooks">Create your first notebook</a> to organize and move notes.
                </p>
              )}
              {book.notes.length ? (
                <ul className="my-book-note-list">{book.notes.map(note => (
                  <li key={note.id} className="my-book-note-item">
                    <p className="my-book-note-text">{note.text}</p>
                    {book.notebooks.length > 0 ? (
                      <button type="button" className="my-book-action-button" onClick={() => startMoveNote(note.id)}>
                        Move to Notebook
                      </button>
                    ) : (
                      <p className="my-book-no-destinations">Create a notebook below before moving this note.</p>
                    )}
                    {movingNoteId === note.id && book.notebooks.length > 0 && (
                      <form className="my-book-move-form" onSubmit={event => confirmMoveNote(event, note.id)}>
                        <label>
                          Destination notebook
                          <select value={moveNotebookId} onChange={event => setMoveNotebookId(event.target.value)} required>
                            <option value="" disabled>Choose a notebook</option>
                            {book.notebooks.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                          </select>
                        </label>
                        <div className="learning-hub-actions">
                          <button type="submit" className="learning-hub-blue">Move to Notebook</button>
                          <button type="button" className="learning-hub-purple" onClick={cancelMoveNote}>Cancel</button>
                        </div>
                      </form>
                    )}
                  </li>
                ))}</ul>
              ) : <p>No quick notes yet.</p>}
            </section>
            <div className="my-book-workspace">
              <section className="my-book-panel" id="my-book-notebooks" aria-labelledby="my-book-notebooks-title">
                <h2 id="my-book-notebooks-title">Notebooks</h2>
                <form className="my-book-form" onSubmit={createNotebook}>
                  <label htmlFor="my-book-name">Notebook name</label>
                  <input id="my-book-name" name="name" maxLength="100" required />
                  <div className="learning-hub-actions"><button className="learning-hub-blue">New Notebook</button></div>
                </form>
                {book.notebooks.length ? (
                  <ul>{book.notebooks.map((item) => (
                    <li key={item.id}><button type="button" className="my-book-link" aria-pressed={item.id === notebook?.id} onClick={() => setSelection({ notebook: item.id })}>{item.name}</button></li>
                  ))}</ul>
                ) : <p>No notebooks yet. Create one to start writing.</p>}
              </section>
              {notebook && (
                <section className="my-book-panel" aria-label="Notebook editor">
                  {isRenaming ? (
                    <form className="my-book-rename-form" onSubmit={saveRename}>
                      <label htmlFor="my-book-rename">Notebook name</label>
                      <input
                        id="my-book-rename"
                        autoFocus
                        maxLength="100"
                        value={renameDraft}
                        onChange={event => setRenameDraft(event.target.value)}
                        aria-invalid={!renameDraft.trim()}
                      />
                      <div className="learning-hub-actions">
                        <button type="submit" className="learning-hub-blue">Save name</button>
                        <button type="button" className="learning-hub-purple" onClick={() => {
                          setIsRenaming(false)
                          setError('')
                        }}>Cancel</button>
                      </div>
                    </form>
                  ) : (
                    <div className="my-book-notebook-heading">
                      <h2>{notebook.name}</h2>
                      <button type="button" className="my-book-action-button" onClick={startRename}>Rename Notebook</button>
                    </div>
                  )}
                  <div className="learning-hub-actions">
                    <button ref={newPageButton} className="learning-hub-purple" onClick={addPage}>+ New Page</button>
                    {notebook.pages.map((item, index) => (
                      <button key={item.id} aria-pressed={item.id === page.id} onClick={() => setSelection({ notebook: notebook.id, page: item.id })}>{index + 1}. {item.title || 'Untitled page'}</button>
                    ))}
                  </div>
                  {page ? (
                    <>
                      <div className="learning-hub-actions" role="group" aria-label="Page actions">
                        <button className="my-book-action-button" disabled={pageIndex === 0} onClick={() => updateNotebook(current => reorderPage(current, page.id, -1))}>Move up</button>
                        <button className="my-book-action-button" disabled={pageIndex === notebook.pages.length - 1} onClick={() => updateNotebook(current => reorderPage(current, page.id, 1))}>Move down</button>
                        <button className="my-book-action-button" onClick={copyPage}>Duplicate page</button>
                        <button className="my-book-action-button" onClick={() => {
                          setDeleteError(false)
                          deleteDialog.current.showModal()
                        }}>Delete page</button>
                      </div>
                        <div className="my-book-form">
                          <label htmlFor="my-book-title">Page title</label>
                          <input id="my-book-title" value={visiblePage.title} onChange={(event) => savePage({ ...visiblePage, title: event.target.value })} />
                          <label htmlFor="my-book-text">Page text</label>
                          <textarea id="my-book-text" rows="9" value={visiblePage.text} onChange={(event) => savePage({ ...visiblePage, text: event.target.value })} />
                          {draft?.id === page.id && <button type="button" onClick={() => savePage(draft)}>Retry save</button>}
                        </div>
                      <dialog ref={deleteDialog} className="learning-hub-dialog my-book-delete-dialog" aria-labelledby="my-book-delete-title">
                        <h2 id="my-book-delete-title">Delete page?</h2>
                        <p>“{visiblePage.title || 'Untitled page'}” will be removed from this notebook.</p>
                        {deleteError && <p role="alert">The page could not be deleted. Try again.</p>}
                        <div className="learning-hub-actions">
                          <button className="learning-hub-purple" autoFocus onClick={() => deleteDialog.current.close()}>Cancel</button>
                          <button className="my-book-delete-button" onClick={confirmDeletePage}>Delete page</button>
                        </div>
                      </dialog>
                    </>
                  ) : <p>This notebook is empty. Select New Page to start writing.</p>}
                </section>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
