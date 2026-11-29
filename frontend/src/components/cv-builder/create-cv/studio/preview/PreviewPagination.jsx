import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from 'lucide-react'
import { useLocale } from '../../../../../lib/locale'

export default function PreviewPagination({ current, total, onNavigate }) {
  const { t } = useLocale()
  const buttons = [
    ['First page', '第一页', ChevronFirst, 1, current === 1],
    ['Previous page', '上一页', ChevronLeft, current - 1, current === 1],
    ['Next page', '下一页', ChevronRight, current + 1, current === total],
    ['Last page', '最后一页', ChevronLast, total, current === total]
  ]

  function renderButton([en, zh, Icon, target, disabled]) {
    return (
      <button key={en} type="button" aria-label={t(en, zh)} title={t(en, zh)} disabled={disabled} onClick={() => onNavigate(target)}>
        <Icon size={16} aria-hidden="true" />
      </button>
    )
  }

  return (
    <nav className="cv-preview-group cv-preview-pagination" aria-label={t('CV preview pages', '简历预览页码')}>
      {buttons.slice(0, 2).map(renderButton)}
      <div className="cv-preview-page-count">
        <select aria-label={t('Go to page', '跳至页面')} value={current} onChange={event => onNavigate(Number(event.target.value))} disabled={total <= 1}>
          {Array.from({ length: total }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}
        </select>
        <span aria-label={t(`of ${total} pages`, `共 ${total} 页`)}>/ {total}</span>
      </div>
      {buttons.slice(2).map(renderButton)}
    </nav>
  )
}
