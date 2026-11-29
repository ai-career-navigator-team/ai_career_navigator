import { useLocale } from '../../../lib/locale'
import { Search, X } from 'lucide-react'
import { useId, useRef } from 'react'
import { getSkillCategory, SKILL_CATEGORIES, SKILL_PROFICIENCY_LEVELS } from './skillDefinitions.js'

const controls = [
  { name: 'category', label: 'Category', allLabel: 'All Skills', options: SKILL_CATEGORIES.map(({ id, label }) => [id, label]) },
  { name: 'proficiency', label: 'Proficiency', allLabel: 'All Levels', options: SKILL_PROFICIENCY_LEVELS.map(({ label }) => [label, label]) },
  { name: 'assessment', label: 'Assessment Status', allLabel: 'All Statuses', options: [
    ['assessed', 'Assessed'], ['not-assessed', 'Not Assessed'],
  ] },
  { name: 'sort', label: 'Sort by', allLabel: 'Default order', options: [
    ['name-asc', 'Name A–Z'], ['name-desc', 'Name Z–A'],
    ['proficiency-desc', 'Highest proficiency'], ['proficiency-asc', 'Lowest proficiency'],
  ] },
]

const copy = {
  'Category': '类别',
  'Proficiency': '熟练程度',
  'Assessment Status': '评估状态',
  'All Skills': '所有技能',
  'All Levels': '所有等级',
  'All Statuses': '所有状态',
  'Sort by': '排序',
  'Default order': '默认顺序',
  'Assessed': '已评估',
  'Not Assessed': '未评估',
  'Name A–Z': '名称 A–Z',
  'Name Z–A': '名称 Z–A',
  'Highest proficiency': '熟练程度最高',
  'Lowest proficiency': '熟练程度最低'
}

export default function SkillListFilters({ query, onChange }) {
  const { t } = useLocale()
  const searchId = useId()
  const searchInput = useRef(null)
  const SelectedCategoryIcon = getSkillCategory(query.category)?.icon

  function clearSearch() {
    onChange('search', '')
    searchInput.current.focus()
  }

  return (
    <div className="skill-profile__filters">
      <div className="skill-profile__field skill-profile__search-field">
        <label htmlFor={searchId}>{t('Search skills','搜索技能')}</label>
        <div className="skill-profile__search">
          <Search size={17} aria-hidden="true" />
          <input
            ref={searchInput}
            id={searchId}
            type="search"
            placeholder={t('Search by skill name','按技能名称搜索')}
            value={query.search}
            onChange={event => onChange('search', event.target.value)}
          />
          {query.search && (
            <button type="button" aria-label={t('Clear search','清除搜索')} title={t('Clear search','清除搜索')} onClick={clearSearch}>
              <X size={17} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      {controls.map(({ name, label, allLabel, options }) => {
        const Icon = name === 'category' ? SelectedCategoryIcon : null

        return (
          <label key={name} className="skill-profile__field">
            {t(label, copy[label] ?? label)}
            <span className="skill-profile__filter-select">
              {Icon && <Icon size={15} aria-hidden="true" />}
              <select name={name} value={query[name]} onChange={event => onChange(name, event.target.value)}>
                <option value="">{t(allLabel, copy[allLabel] ?? allLabel)}</option>
                {options.map(([value, text]) => <option key={value} value={value}>{t(text, copy[text] ?? text)}</option>)}
              </select>
            </span>
          </label>
        )
      })}
    </div>
  )
}
