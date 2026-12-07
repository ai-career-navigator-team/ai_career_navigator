export const MAX_CV_FILE_SIZE = 20_000_000
export const cvFileAccept = '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export const cvFileErrors = {
  unsupported: 'Please upload your CV in PDF or DOCX format.',
  tooLarge: 'Your document exceeds the maximum file size of 20 MB.',
  empty: 'This document is empty. Please select another CV.',
  invalid: 'The selected document does not appear to match its file format.',
  multiple: 'Please select only one CV at a time.',
  preview: "We couldn't display a preview of this document."
}

const formatTypes = {
  pdf: ['application/pdf'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip', 'application/x-zip-compressed']
}
const genericTypes = new Set(['', 'application/octet-stream', 'binary/octet-stream'])
const packageParts = new Set(['[Content_Types].xml', '_rels/.rels', 'word/document.xml'])

// Inspect the ZIP directory and required package entries without extracting document content.
async function readDocxPackage(file) {
  const tailStart = Math.max(0, file.size - (22 + 65_535))
  const tail = new DataView(await file.slice(tailStart).arrayBuffer())
  for (let end = tail.byteLength - 22; end >= 0; end--) {
    if (tail.getUint32(end, true) !== 0x06054b50 ||
        end + 22 + tail.getUint16(end + 20, true) !== tail.byteLength) continue

    const entries = tail.getUint16(end + 10, true)
    const length = tail.getUint32(end + 12, true)
    const offset = tail.getUint32(end + 16, true)
    if (tail.getUint16(end + 4, true) !== 0 || tail.getUint16(end + 6, true) !== 0 ||
        tail.getUint16(end + 8, true) !== entries || entries < packageParts.size ||
        offset + length !== tailStart + end) return false

    const directory = await file.slice(offset, offset + length).arrayBuffer()
    const view = new DataView(directory)
    const names = new TextDecoder()
    const parts = new Map()
    let position = 0

    for (let index = 0; index < entries; index++) {
      if (position + 46 > length || view.getUint32(position, true) !== 0x02014b50) return false
      const nameLength = view.getUint16(position + 28, true)
      const next = position + 46 + nameLength + view.getUint16(position + 30, true) + view.getUint16(position + 32, true)
      if (next > length) return false

      const name = names.decode(new Uint8Array(directory, position + 46, nameLength))
      if (packageParts.has(name)) {
        const flags = view.getUint16(position + 8, true)
        const method = view.getUint16(position + 10, true)
        const compressedSize = view.getUint32(position + 20, true)
        const localOffset = view.getUint32(position + 42, true)
        if (parts.has(name) || flags & 1 || (method !== 0 && method !== 8) ||
            !compressedSize || localOffset + 30 + nameLength + compressedSize > offset) return false
        parts.set(name, { localOffset, nameLength, compressedSize, method, size: view.getUint32(position + 24, true) })
      }

      position = next
    }

    if (position !== length || parts.size !== packageParts.size) return false
    for (const [name, { localOffset, nameLength, compressedSize, method }] of parts) {
      const header = await file.slice(localOffset, localOffset + 30 + nameLength).arrayBuffer()
      const local = new DataView(header)
      if (local.getUint32(0, true) !== 0x04034b50 || local.getUint16(6, true) & 1 ||
          local.getUint16(8, true) !== method || local.getUint16(26, true) !== nameLength ||
          localOffset + header.byteLength + local.getUint16(28, true) + compressedSize > offset ||
          names.decode(new Uint8Array(header, 30)) !== name) return false
    }
    return parts
  }
  return false
}

export async function validateCVFile(file) {
  const format = file.name.match(/\.(pdf|docx)$/i)?.[1].toLowerCase()
  if (!format) return { error: cvFileErrors.unsupported }
  if (file.size === 0) return { error: cvFileErrors.empty }
  if (file.size > MAX_CV_FILE_SIZE) return { error: cvFileErrors.tooLarge }

  const type = file.type.toLowerCase()
  if (!genericTypes.has(type) && !formatTypes[format].includes(type)) return { error: cvFileErrors.invalid }

  try {
    const header = new Uint8Array(await file.slice(0, 8).arrayBuffer())
    const matches = format === 'pdf'
      ? /^%PDF-\d\.\d$/.test(new TextDecoder().decode(header))
      : header[0] === 0x50 && header[1] === 0x4b && header[2] === 0x03 && header[3] === 0x04 && await readDocxPackage(file)
    return matches ? { format } : { error: cvFileErrors.invalid }
  } catch {
    return { error: cvFileErrors.invalid }
  }
}

export async function readDocxPreviewXML(file) {
  const parts = await readDocxPackage(file)
  const document = parts && parts.get('word/document.xml')
  const limit = 2_000_000
  if (!document || document.size > limit) throw new Error(cvFileErrors.preview)

  const { localOffset, nameLength, compressedSize, method } = document
  const header = new DataView(await file.slice(localOffset, localOffset + 30).arrayBuffer())
  const offset = localOffset + 30 + nameLength + header.getUint16(28, true)
  const stream = file.slice(offset, offset + compressedSize).stream()
  const reader = (method === 0 ? stream : stream.pipeThrough(new DecompressionStream('deflate-raw'))).getReader()
  const decoder = new TextDecoder()
  let length = 0
  let xml = ''
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > limit) throw new Error(cvFileErrors.preview)
      xml += decoder.decode(value, { stream: true })
    }
  } finally {
    await reader.cancel()
  }
  if (length !== document.size) throw new Error(cvFileErrors.preview)
  return xml + decoder.decode()
}
