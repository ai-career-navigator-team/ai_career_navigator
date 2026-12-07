import assert from 'node:assert/strict'
import test from 'node:test'
import { moveQuickNote, renameNotebook } from './myBookActions.js'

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
