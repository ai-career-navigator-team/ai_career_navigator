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

export function reorderPage(notebook, pageId, direction) {
  const index = notebook.pages.findIndex(page => page.id === pageId)
  const target = index + direction
  if (index < 0 || ![-1, 1].includes(direction) || target < 0 || target >= notebook.pages.length) {
    throw new Error('Page cannot be moved in that direction.')
  }

  const pages = [...notebook.pages]
  const [page] = pages.splice(index, 1)
  pages.splice(target, 0, page)
  return { ...notebook, pages }
}

export function duplicatePage(notebook, pageId, copyId, draft) {
  const index = notebook.pages.findIndex(page => page.id === pageId)
  if (index < 0) throw new Error('Page could not be found.')

  const pages = [...notebook.pages]
  const source = draft ?? pages[index]
  pages.splice(index + 1, 0, { ...source, id: copyId })
  return { ...notebook, pages }
}

export function deletePage(notebook, pageId) {
  const index = notebook.pages.findIndex(page => page.id === pageId)
  if (index < 0) throw new Error('Page could not be found.')

  const pages = notebook.pages.filter(page => page.id !== pageId)
  return { notebook: { ...notebook, pages }, nextPageId: (pages[index] ?? pages[index - 1])?.id }
}
