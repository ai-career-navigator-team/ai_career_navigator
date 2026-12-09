import { useLocale } from '../../../../lib/locale'
import { CloudUpload } from 'lucide-react'

export default function CVUpload({ browseRef, onBrowse, dropProps, dragging }) {
  const { t } = useLocale()
  return (
    <article className="analyze-cv-card analyze-cv-source" data-dragging={dragging || undefined} {...dropProps}>
      <span className="analyze-cv-icon"><CloudUpload size={23} aria-hidden="true" /></span>
      <h3>{t('Upload CV','上传简历')}</h3>
      <p>{t('Drag and drop your CV here.','将简历拖放到此处。')}</p>
      <button ref={browseRef} type="button" className="analyze-cv-button" onClick={onBrowse}>{t('Browse Files','浏览文件')}</button>
      <p className="analyze-cv-support">{t('PDF, DOCX · Max 5 MiB', 'PDF 或 DOCX · 最大 5 MiB')}</p>
    </article>
  )
}
