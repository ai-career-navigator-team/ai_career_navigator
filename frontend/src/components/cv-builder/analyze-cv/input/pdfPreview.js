// Keep URL ownership synchronous so rapid clicks cannot leak a superseded URL.
export function createPDFPreview(file) {
  const url = URL.createObjectURL(file.type === 'application/pdf' ? file : new Blob([file], { type: 'application/pdf' }))
  let open = true
  return {
    url,
    close() {
      if (!open) return
      open = false
      URL.revokeObjectURL(url)
    }
  }
}
