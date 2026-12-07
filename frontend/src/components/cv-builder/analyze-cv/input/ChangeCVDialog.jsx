import { useLocale } from '../../../../lib/locale'
import { CloudUpload, FolderOpen, X } from 'lucide-react'
import { CVDialog } from '../../my-cvs/CVManagementDialog'

export default function ChangeCVDialog({ onUpload, onSaved, onClose }) {
  const { t } = useLocale()
  return (
    <CVDialog label={t('Change CV', '更换简历')} className="analyze-cv-picker-dialog analyze-cv-change-dialog" onClose={onClose}>
      <header className="analyze-cv-picker-header">
        <div><h2>{t('Change CV', '更换简历')}</h2><p>{t('Choose a source for your replacement CV.', '选择替换简历的来源。')}</p></div>
        <button type="button" className="analyze-cv-button analyze-cv-icon-button" aria-label={t('Close change CV', '关闭更换简历窗口')} onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <div className="analyze-cv-selected-actions">
        <button type="button" className="analyze-cv-button" onClick={onUpload}><CloudUpload size={18} aria-hidden="true" /> {t('Upload CV', '上传简历')}</button>
        <button type="button" className="analyze-cv-button" onClick={onSaved}><FolderOpen size={18} aria-hidden="true" /> {t('My CVs', '我的简历')}</button>
      </div>
      <footer className="analyze-cv-picker-footer">
        <button type="button" className="analyze-cv-button" onClick={onClose}>{t('Cancel', '取消')}</button>
      </footer>
    </CVDialog>
  )
}
