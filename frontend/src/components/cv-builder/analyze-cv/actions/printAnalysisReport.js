function add(parent, tag, value) {
  const node = parent.ownerDocument.createElement(tag)
  node.textContent = String(value ?? 'Unavailable')
  parent.appendChild(node)
  return node
}

function addValue(parent, value, t, depth = 0) {
  if (depth > 12 || value == null) {
    add(parent, 'p', t('Unavailable', '不可用'))
  } else if (Array.isArray(value)) {
    if (!value.length) add(parent, 'p', t('No records', '暂无记录'))
    for (const item of value) addValue(add(parent, 'article', ''), item, t, depth + 1)
  } else if (typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (['id', 'operationId', 'workspaceId', 'sourceId'].includes(key)) continue
      const group = add(parent, 'div', '')
      add(group, 'strong', key.replace(/([a-z])([A-Z])/g, '$1 $2'))
      addValue(group, item, t, depth + 1)
    }
  } else add(parent, 'p', value)
}

export function printAnalysisReport(result, t, locale) {
  if (!result || result.provenance !== 'live') throw new Error('Invalid report')
  const popup = window.open('', '_blank', 'width=900,height=750')
  if (!popup) throw new Error('Report window unavailable')
  try {
    popup.opener = null
    const doc = popup.document
    doc.title = t('CV Analysis Report', '简历分析报告')
    doc.documentElement.lang = locale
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
    const print = add(root, 'button', t('Print / Save as PDF', '打印或保存为 PDF'))
    print.type = 'button'
    print.addEventListener('click', () => popup.print())
    add(root, 'h1', doc.title)
    add(root, 'p', result.context?.document?.name ?? t('Résumé', '简历'))
    if (result.completedAt) add(root, 'p', new Date(result.completedAt).toLocaleString(locale))
    for (const [en, zh, value] of [
      ['Overall Score', '总分', result.overall],
      ['Score Breakdown', '各项评分', result.categories],
      ['Detailed Feedback', '详细反馈', result.findings],
      ['Section Analysis', '内容分析', result.sections],
      ['Recommendations', '改进建议', result.recommendations],
      ['Summary', '总结', result.summary],
    ]) {
      const section = add(root, 'section', '')
      add(section, 'h2', t(en, zh))
      addValue(section, value, t)
    }
    popup.focus()
  } catch (error) {
    popup.close()
    throw error
  }
}
