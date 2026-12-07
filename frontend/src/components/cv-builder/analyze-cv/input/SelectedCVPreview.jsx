import { useLocale } from '../../../../lib/locale'
import { CircleCheck, FileText, X } from 'lucide-react'
import CVThumbnail from '../../my-cvs/CVThumbnail'
import { savedCVDate } from '../utils/savedCVDetails'

const fileSize = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })

export default function SelectedCVPreview({ selection, heading, previewButton, onPreview, onChange, onRemove, dropProps, dragging }) {
  const { t } = useLocale()
  const { file, format, record } = selection
  const saved = selection.source === 'saved'
  const size = !file ? null : file.size >= 1_000_000 ? `${fileSize.format(file.size / 1_000_000)} MB` : `${fileSize.format(file.size)} bytes`
  const canPreview = saved || format === 'pdf'

  return (
    <article className="analyze-cv-card analyze-cv-selected" data-dragging={dragging || undefined} {...dropProps}>
      <div className="analyze-cv-selected-header">
        {saved ? <CVThumbnail cv={record} /> : <span className="analyze-cv-icon"><FileText size={23} aria-hidden="true" /></span>}
        <div>
          <h3 ref={heading} tabIndex={-1} dir="auto">{saved ? record.title || t('Untitled CV', '未命名简历') : file.name}</h3>
          <p>{saved ? t(`Source: My CVs · Updated ${savedCVDate(record)}`, `来源：我的简历 · 更新于 ${savedCVDate(record)}`) : `${format.toUpperCase()} · ${size}`}</p>
        </div>
        <button type="button" className="analyze-cv-button analyze-cv-icon-button" onClick={onRemove}
          aria-label={t('Remove selection', '清除选择')} title={t('Remove selection', '清除选择')}><X size={18} aria-hidden="true" /></button>
      </div>
      <p className="analyze-cv-success"><CircleCheck size={17} aria-hidden="true" /> {t('CV selected successfully', '已选择简历')}</p>
      <p className="analyze-cv-support">{t('Ready for analysis', '可以开始分析')} · {saved ? t('Completed CV from My CVs.', '来自我的简历的成稿。')
        : t('Preliminary file checks passed.', '文件已通过初步检查。')}</p>
      <div className="analyze-cv-selected-actions">
        <button ref={previewButton} type="button" className="analyze-cv-button" aria-haspopup={canPreview ? 'dialog' : undefined}
          disabled={!canPreview} onClick={onPreview}>{t('Preview CV', '预览简历')}</button>
        <button type="button" className="analyze-cv-button" aria-haspopup="dialog" onClick={onChange}>{t('Change CV', '更换简历')}</button>
      </div>
      {!canPreview && <p className="analyze-cv-support">{t('DOCX preview is currently unavailable.', '暂不支持 DOCX 预览。')}</p>}
    </article>
  )
}
