import { ArrowLeftRight, Expand, Maximize, Minimize, Minus, Plus, ScanLine } from 'lucide-react'
import { useLocale } from '../../../../../lib/locale'

const levels = Array.from({ length: 36 }, (_, index) => 25 + index * 5)
const displayModes = [
  ['width', 'Fit Width', '适应宽度', ArrowLeftRight],
  ['page', 'Fit Page', '适应页面', Expand],
  ['actual', 'Actual Size', '实际大小', ScanLine]
]

export default function PreviewToolbar({ mode, zoom, scale, expanded, onZoom, onMode, onFullscreen, children }) {
  const { t } = useLocale()
  const percent = Math.round(scale * 100)
  const stepFrom = mode === 'manual' ? zoom : Math.round(percent / 5) * 5
  const step = delta => onZoom(Math.max(25, Math.min(200, stepFrom + delta)))
  const FullscreenIcon = expanded ? Minimize : Maximize
  const fullscreenLabel = expanded ? t('Exit Fullscreen', '退出全屏') : t('Fullscreen', '全屏')

  return (
    <div className="cv-preview-controls" role="group" aria-label={t('Preview tools', '预览工具')}>
      <div className="cv-preview-group cv-preview-zoom" role="group" aria-label={t('Zoom', '缩放')}>
        <button type="button" aria-label={t('Zoom out', '缩小')} title={t('Zoom out', '缩小')} onClick={() => step(-5)} disabled={percent <= 25}>
          <Minus size={16} aria-hidden="true" />
        </button>
        <select aria-label={t('Zoom percentage', '缩放比例')} value={mode === 'manual' ? zoom : 'fit'} onChange={event => onZoom(Number(event.target.value))}>
          {mode !== 'manual' && <option value="fit" disabled>{percent}%</option>}
          {levels.map(level => <option key={level} value={level}>{level}%</option>)}
        </select>
        <button type="button" aria-label={t('Zoom in', '放大')} title={t('Zoom in', '放大')} onClick={() => step(5)} disabled={percent >= 200}>
          <Plus size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="cv-preview-group cv-preview-display" role="group" aria-label={t('Display', '显示')}>
        {displayModes.map(([value, en, zh, Icon]) => (
          <button key={value} type="button" aria-label={t(en, zh)} title={t(en, zh)} aria-pressed={mode === value} onClick={() => onMode(value)}>
            <Icon size={16} aria-hidden="true" />
          </button>
        ))}
        <button type="button" data-preview-fullscreen aria-label={fullscreenLabel} title={fullscreenLabel} onClick={onFullscreen}>
          <FullscreenIcon size={16} aria-hidden="true" />
        </button>
      </div>
      {children}
    </div>
  )
}
