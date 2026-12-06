import { useUser } from '../../context/UserContext'
import { isCVWorkspaceActive } from '../../services/cvWorkspace'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import LearningHubNavigation from './LearningHubNavigation'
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
  const [book, setBook] = useState(() => loadBook(workspaceId))
  const [error, setError] = useState('')
  const [selection, setSelection] = useState({})
  const [drafts, setDrafts] = useState({})
  const [params, setParams] = useSearchParams()
  const quickNoteOpen = params.has('quick-note')
  const notebook = book?.notebooks.find((item) => item.id === selection.notebook)
  const page = notebook?.pages.find((item) => item.id === selection.page) ?? notebook?.pages[0]
  const draft = drafts[page?.id]
  const visiblePage = draft ?? page

  function save(change) {
    try {
      const next = change(readBook(workspaceId))
      localStorage.setItem(storageKey + ':' + workspaceId, JSON.stringify(next))
      setBook(next)
      setError('')
      return true
    } catch {
      setError('Could not save on this device. Check browser storage and try again.')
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
    return save((current) => ({
      ...current,
      notebooks: current.notebooks.map((item) => item.id === notebook.id ? change(item) : item),
    }))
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

  function saveNote(event) {
    event.preventDefault()
    const text = new FormData(event.currentTarget).get('note').trim()
    if (!text) return
    const note = { id: crypto.randomUUID(), text }
    if (save((current) => ({ ...current, notes: [note, ...current.notes] }))) {
      setParams({}, { replace: true })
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
              {book.notes.length
                ? <ul>{book.notes.map((note) => <li key={note.id}>{note.text}</li>)}</ul>
                : <p>No quick notes yet.</p>}
            </section>
            <div className="my-book-workspace">
              <section className="my-book-panel" aria-labelledby="my-book-notebooks">
                <h2 id="my-book-notebooks">Notebooks</h2>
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
                  <h2>{notebook.name}</h2>
                  <div className="learning-hub-actions">
                    <button className="learning-hub-purple" onClick={addPage}>+ New Page</button>
                    {notebook.pages.map((item, index) => (
                      <button key={item.id} aria-pressed={item.id === page.id} onClick={() => setSelection({ notebook: notebook.id, page: item.id })}>{index + 1}. {item.title || 'Untitled page'}</button>
                    ))}
                  </div>
                  <div className="my-book-form">
                    <label htmlFor="my-book-title">Page title</label>
                    <input id="my-book-title" value={visiblePage.title} onChange={(event) => savePage({ ...visiblePage, title: event.target.value })} />
                    <label htmlFor="my-book-text">Page text</label>
                    <textarea id="my-book-text" rows="9" value={visiblePage.text} onChange={(event) => savePage({ ...visiblePage, text: event.target.value })} />
                    {draft?.id === page.id && <button type="button" onClick={() => savePage(draft)}>Retry save</button>}
                  </div>
                </section>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
