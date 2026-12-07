function add(parent, tag, value) {
  const node = parent.ownerDocument.createElement(tag)
  node.textContent = String(value ?? 'Unavailable')
  parent.appendChild(node)
  return node
}

function addValue(parent, value, depth = 0) {
  if (depth > 12 || value == null) {
    add(parent, 'p', 'Unavailable')
  } else if (Array.isArray(value)) {
    if (!value.length) add(parent, 'p', 'No records')
    for (const item of value) addValue(add(parent, 'article', ''), item, depth + 1)
  } else if (typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (['id', 'operationId', 'workspaceId', 'sourceId'].includes(key)) continue
      const group = add(parent, 'div', '')
      add(group, 'strong', key.replace(/([a-z])([A-Z])/g, '$1 $2'))
      addValue(group, item, depth + 1)
    }
  } else add(parent, 'p', value)
}

export function printAnalysisReport(result) {
  if (!result || !['live', 'demo'].includes(result.provenance)) throw new Error('Invalid report')
  const popup = window.open('', '_blank', 'width=900,height=750')
  if (!popup) throw new Error('Report window unavailable')
  try {
    popup.opener = null
    const doc = popup.document
    doc.title = 'CV Analysis Report'
    doc.documentElement.lang = 'en'
    const style = doc.createElement('style')
    style.textContent = `
      @page { size: A4; margin: 16mm; }
      body { font: 14px/1.55 system-ui,sans-serif; color:#171717; background:#fff; max-width:850px; margin:24px auto; padding:16px; overflow-wrap:anywhere; }
      h1 { font-size:28px; } h2 { font-size:19px; border-bottom:1px solid #ccc; }
      p { white-space:pre-wrap; margin:4px 0 10px; }
      article { border-bottom:1px solid #ddd; padding:10px 0; }
      section { margin:24px 0; } strong { text-transform:capitalize; }
      h2,strong { break-after:avoid; } button { padding:12px 20px; cursor:pointer; }
      @media screen and (prefers-color-scheme:dark) { body { background:#171717; color:#f5f5f5; } }
      @media print { body { margin:0; padding:0; max-width:none; background:#fff; color:#171717; } button { display:none; } }
    `
    doc.head.appendChild(style)
    const root = doc.body
    const print = add(root, 'button', 'Print / Save as PDF')
    print.type = 'button'
    print.addEventListener('click', () => popup.print())
    add(root, 'h1', 'CV Analysis Report')
    add(root, 'p', 'AI CAREER — Analyze CV')
    if (result.provenance === 'demo') {
      add(root, 'strong', 'DEMONSTRATION — NOT A REAL CV EVALUATION')
      add(root, 'p', 'Synthetic scores and findings.')
    } else add(root, 'p', result.context?.document?.name ?? 'CV')
    add(root, 'p', `Status: ${result.status ?? 'Unavailable'}`)
    add(root, 'p', `Completed: ${result.completedAt ?? 'Unavailable'}`)
    for (const [title, value] of [
      ['Overall Score', result.overall], ['Score Breakdown', result.categories],
      ['Detailed Feedback', result.findings], ['Section Analysis', result.sections],
      ['Recommendations', result.recommendations], ['Summary', result.summary],
    ]) {
      const section = add(root, 'section', '')
      add(section, 'h2', title)
      addValue(section, value)
    }
    popup.focus()
  } catch (error) {
    popup.close()
    throw error
  }
}
