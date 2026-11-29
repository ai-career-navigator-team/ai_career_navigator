import { useLocale } from '../../../lib/locale.js'
import { cvLabel } from '../cvLabels.js'
import { Grid2X2, List, Search } from 'lucide-react'

export default function CVLibraryControls({ query, status, sort, view, onQuery, onStatus, onSort, onView }) {
  const { locale, t } = useLocale()
  const label = (value) => cvLabel(value, locale)
  return (
    <div className="my-cvs-controls">
      <label className="cv-gallery-field">
        <span>{t('Search CVs', '搜索简历')}</span>
        <div className="my-cvs-search">
          <Search size={17} aria-hidden="true" />
          <input type="search" value={query} onChange={event => onQuery(event.target.value)} placeholder={t('Search name or template', '按名称或模板搜索')} />
        </div>
      </label>
      <label className="cv-gallery-field">
        <span>{t('Status', '状态')}</span>
        <select value={status} onChange={event => onStatus(event.target.value)}>
          <option value="all">{t('All CVs', '所有简历')}</option>
          <option value="completed">{label('Completed')}</option>
          <option value="draft">{t('Drafts', '草稿')}</option>
        </select>
      </label>
      <label className="cv-gallery-field">
        <span>{t('Sort by', '排序方式')}</span>
        <select value={sort} onChange={event => onSort(event.target.value)}>
          <option value="modified">{t('Last modified', '最近修改')}</option>
          <option value="created">{t('Creation date', '创建日期')}</option>
          <option value="name">{t('Name (A–Z)', '名称（A–Z）')}</option>
        </select>
      </label>
      <div className="cv-section-actions" role="group" aria-label={t('CV display', '简历显示方式')}>
        <button type="button" className="cv-design-action" aria-pressed={view === 'grid'} onClick={() => onView('grid')}>
          <Grid2X2 size={16} aria-hidden="true" /> {t('Grid', '网格')}
        </button>
        <button type="button" className="cv-design-action" aria-pressed={view === 'list'} onClick={() => onView('list')}>
          <List size={16} aria-hidden="true" /> {t('List', '列表')}
        </button>
      </div>
    </div>
  )
}
