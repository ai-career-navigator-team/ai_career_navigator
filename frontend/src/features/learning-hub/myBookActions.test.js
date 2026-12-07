import assert from 'node:assert/strict'
import test from 'node:test'
import { deletePage, duplicatePage, moveQuickNote, renameNotebook, reorderPage } from './myBookActions.js'

function createBook() {
  return {
    notebooks: [
      { id: 'notebook-1', name: 'Current', pages: [{ id: 'page-1', title: 'Existing', text: 'Keep me.' }] },
      { id: 'notebook-2', name: 'Destination', pages: [] }
    ],
    notes: [
      { id: 'note-1', text: 'A complete note\nwith multiple lines.' },
      { id: 'note-2', text: 'Stay in the inbox.' }
    ]
  }
}

test('renaming trims the name and preserves every existing page', () => {
  const book = createBook()

  const renamed = renameNotebook(book.notebooks[0], '  Renamed  ')

  assert.equal(renamed.name, 'Renamed')
  assert.deepEqual(renamed.pages, book.notebooks[0].pages)
  assert.equal(book.notebooks[0].name, 'Current')
  assert.throws(() => renameNotebook(book.notebooks[0], '  '), /cannot be empty/)
})

test('moving a quick note creates a full-text page and removes only that inbox note', () => {
  const book = createBook()

  const moved = moveQuickNote(book, 'note-1', 'notebook-2', 'page-2')

  assert.deepEqual(moved.notebooks[1].pages, [{
    id: 'page-2',
    title: 'Quick note',
    text: 'A complete note\nwith multiple lines.'
  }])
  assert.deepEqual(moved.notes, [book.notes[1]])
  assert.deepEqual(book.notebooks[1].pages, [])
  assert.equal(book.notes.length, 2)
})

test('moving a note requires an existing destination and leaves the source untouched', () => {
  const book = createBook()

  assert.throws(
    () => moveQuickNote(book, 'note-1', 'missing-notebook', 'page-2'),
    /Destination notebook could not be found/
  )
  assert.equal(book.notes.length, 2)
})

test('duplicate and reorder preserve complete page content and distinct identities', () => {
  const [notebook] = createBook().notebooks
  const draft = { ...notebook.pages[0], title: 'Draft', text: 'Draft\ntext' }
  const duplicated = duplicatePage(notebook, 'page-1', 'page-2', draft)

  assert.deepEqual(duplicated.pages, [notebook.pages[0], { ...draft, id: 'page-2' }])
  assert.deepEqual(reorderPage(duplicated, 'page-2', -1).pages, [...duplicated.pages].reverse())
  assert.throws(() => reorderPage(duplicated, 'page-2', 1), /cannot be moved/)
  assert.equal(notebook.pages.length, 1)
})

test('deletion selects the next or previous page and supports an empty notebook', () => {
  const [original] = createBook().notebooks
  const notebook = duplicatePage(original, 'page-1', 'page-2')

  assert.equal(deletePage(notebook, 'page-1').nextPageId, 'page-2')
  assert.equal(deletePage(notebook, 'page-2').nextPageId, 'page-1')
  assert.deepEqual(deletePage(original, 'page-1'), {
    notebook: { ...original, pages: [] },
    nextPageId: undefined,
  })
  assert.throws(() => deletePage(original, 'missing'), /could not be found/)
})
