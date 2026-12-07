import assert from 'node:assert/strict'
import test from 'node:test'
import { Document, Packer, Paragraph } from 'docx'
import { validateAnalysisResult } from '../analysisResultValidation.js'
import { createMockResult } from '../development/mockAnalysisResults.js'
import { cvFileErrors, MAX_CV_FILE_SIZE, readDocxPreviewXML, validateCVFile } from '../input/cvFileValidation.js'
import { createPDFPreview } from '../input/pdfPreview.js'

const pdf = (parts, name = 'synthetic.pdf', type = 'application/pdf') => new File(parts, name, { type })

test('incomplete array storage cannot bypass validation in score categories or criteria', () => {
  const attempt = 'audit-attempt'
  const result = createMockResult(attempt, 'completed')
  assert.ok(validateAnalysisResult(result, attempt, 'completed'))
  delete result.categories[1]
  assert.equal(validateAnalysisResult(result, attempt, 'completed'), null)

  const criteriaResult = createMockResult(attempt, 'completed')
  const sparseCriteria = new Array(2)
  sparseCriteria[0] = { id: 'ats_compatibility.extractability', points: 1 }
  criteriaResult.categories[0].criteria = sparseCriteria
  assert.equal(validateAnalysisResult(criteriaResult, attempt, 'completed'), null)
})

test('upload intake checks extension, MIME, size, signatures and basic DOCX package structure', async () => {
  const document = new Document({ sections: [{ children: [new Paragraph('Synthetic audit document')] }] })
  const docx = await Packer.toBuffer(document)
  const docxType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  assert.deepEqual(await validateCVFile(new File([docx], 'synthetic.DOCX', { type: docxType })), { format: 'docx' })
  assert.deepEqual(await validateCVFile(pdf(['%PDF-1.7'])), { format: 'pdf' })
  assert.deepEqual(await validateCVFile(pdf(['%PDF-1.7'], 'synthetic.pdf', 'application/octet-stream')), { format: 'pdf' })
  for (const [file, error] of [
    [pdf(['hello'], 'synthetic.txt'), cvFileErrors.unsupported],
    [pdf(['%PDF-1.7'], 'synthetic.pdf', 'text/plain'), cvFileErrors.invalid],
    [pdf([]), cvFileErrors.empty],
    [pdf(['incorrect signature']), cvFileErrors.invalid],
    [pdf([new Uint8Array(MAX_CV_FILE_SIZE + 1)]), cvFileErrors.tooLarge],
    [new File([docx.subarray(0, 20)], 'truncated.docx', { type: docxType }), cvFileErrors.invalid],
    [new File([docx], 'mismatched.pdf', { type: 'application/pdf' }), cvFileErrors.invalid]
  ]) assert.equal((await validateCVFile(file)).error, error)
})

test('DOCX preview reads real document XML and rejects oversized or malformed packages', async () => {
  const file = async text => new File([await Packer.toBuffer(new Document({
    sections: [{ children: [new Paragraph(text)] }]
  }))], 'preview.docx')

  assert.match(await readDocxPreviewXML(await file('Synthetic résumé · 履歴書')), /Synthetic résumé · 履歴書/)
  await assert.rejects(readDocxPreviewXML(await file('a'.repeat(2_000_001))), /couldn't display a preview/)
  await assert.rejects(readDocxPreviewXML(new File(['invalid'], 'preview.docx')), /couldn't display a preview/)
})

test('each PDF preview owns a single URL and releases it once', t => {
  const created = []
  const revoked = []
  t.mock.method(URL, 'createObjectURL', blob => {
    created.push(blob)
    return 'blob:synthetic-' + created.length
  })
  t.mock.method(URL, 'revokeObjectURL', url => revoked.push(url))
  const typed = pdf(['%PDF-1.7'])
  const first = createPDFPreview(typed)
  const second = createPDFPreview(pdf(['%PDF-1.7'], 'generic.pdf', ''))
  assert.equal(created[0], typed)
  assert.equal(created[1].type, 'application/pdf')
  first.close()
  first.close()
  second.close()
  assert.deepEqual(revoked, [first.url, second.url])
})
