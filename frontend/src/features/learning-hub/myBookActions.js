export function renameNotebook(notebook, name) {
  const trimmedName = name.trim()
  if (!trimmedName) throw new Error('Notebook name cannot be empty.')
  return { ...notebook, name: trimmedName }
}

export function moveQuickNote(book, noteId, notebookId, pageId) {
  const note = book.notes.find(item => item.id === noteId)
  const destination = book.notebooks.find(item => item.id === notebookId)
  if (!note) throw new Error('Quick note could not be found.')
  if (!destination) throw new Error('Destination notebook could not be found.')

  return {
    ...book,
    notes: book.notes.filter(item => item.id !== noteId),
    notebooks: book.notebooks.map(notebook => notebook.id === notebookId
      ? {
          ...notebook,
          pages: [...notebook.pages, { id: pageId, title: 'Quick note', text: note.text }]
        }
      : notebook)
  }
}
