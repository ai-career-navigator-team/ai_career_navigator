import { useLocale } from '../../../lib/locale'

const selections = [
  ['type', 'Interview type', [
    ['all', 'All Types'], ['technical', 'Technical'], ['behavioral', 'Behavioral'], ['mixed', 'General'], ['custom', 'Custom']
  ]],
  ['status', 'Interview status', [
    ['all', 'All Statuses'], ['completed','Completed'], ['in_progress','In Progress'], ['paused','Paused'], ['early','Ended Early']
  ]],
  ['period', 'Date range', [
    ['all', 'All Time'], ['1', 'Today'], ['7', 'Last 7 Days'], ['30', 'Last 30 Days'], ['90', 'Last 90 Days'], ['custom', 'Custom Date Range']
  ]],
  ['evaluation', 'Evaluation status', [
    ['all', 'All Evaluations'], ['ai','Evaluated'], ['pending','Pending'], ['unavailable','Unavailable']
  ]],
  ['sort', 'Sort by', [
    ['newest', 'Newest First'], ['oldest', 'Oldest First'], ['highest', 'Highest Score'],
    ['lowest', 'Lowest Score']
  ]]
]

export default function HistoryControls({ filters, range, count, onChange, onClear }) {
  const { t } = useLocale()
  const labels = {
    'Interview type': '面试类型', 'Interview status': '面试状态', 'Date range': '日期范围',
    'Evaluation status': '评估状态', 'Sort by': '排序', 'All Types': '全部类型', 'All Statuses': '全部状态',
    'All Time': '所有时间', 'All Evaluations': '全部评估', 'Today': '今天', 'Completed': '已完成',
    'Paused': '已暂停', 'In Progress': '进行中', 'Ended Early': '提前结束', 'Unavailable': '暂不可用',
    'Pending': '等待中', 'Evaluated': '已评估', 'Technical': '技术', 'Behavioral': '行为',
    'General': '通用', 'Custom': '自定义', 'Newest First': '最新优先', 'Oldest First': '最早优先',
    'Highest Score': '评分最高', 'Lowest Score': '评分最低',
    'Last 7 Days': '最近 7 天', 'Last 30 Days': '最近 30 天', 'Last 90 Days': '最近 90 天', 'Custom Date Range': '自定义日期范围'
  }
  return (
    <section className="interview-history-controls" aria-label={t('Search and filter interview history', '搜索和筛选面试历史')}>
      <div className="interview-history-filter-grid">
        <label>
          <span>{t('Search interviews','搜索面试')}</span>
          <input type="search" value={filters.search} placeholder={t('Search interviews…', '搜索面试…')}
            onChange={event => onChange('search', event.target.value)} />
        </label>
        {selections.map(([name, label, options]) => (
          <label key={name}>
            <span>{t(label, labels[label] ?? label)}</span>
            <select name={name} value={filters[name]} onChange={event => onChange(name, event.target.value)}>
              {options.map(([value, text]) => <option key={value} value={value}>{t(text, labels[text] ?? text)}</option>)}
            </select>
          </label>
        ))}
        {filters.period === 'custom' && (
          <>
            <label>
              <span>{t('From date', '开始日期')}</span>
              <input type="date" name="from" value={filters.from} aria-invalid={range.invalid || undefined}
                aria-describedby={range.invalid ? 'interview-history-date-error' : undefined}
                onChange={event => onChange('from', event.target.value)} />
            </label>
            <label>
              <span>{t('To date', '结束日期')}</span>
              <input type="date" name="to" value={filters.to} aria-invalid={range.invalid || undefined}
                aria-describedby={range.invalid ? 'interview-history-date-error' : undefined}
                onChange={event => onChange('to', event.target.value)} />
            </label>
          </>
        )}
      </div>
      {range.invalid && <p id="interview-history-date-error" role="alert">{t('Enter a valid date range with the start on or before the end.', '请输入有效的日期范围，开始日期不得晚于结束日期。')}</p>}
      <div className="interview-history-toolbar">
        <p role="status">{t(`${count} matching ${count === 1 ? 'interview' : 'interviews'}`, `找到 ${count} 条面试记录`)}</p>
        <button type="button" className="interview-secondary" onClick={onClear}>{t('Clear Filters','清除筛选')}</button>
      </div>
    </section>
  )
}
