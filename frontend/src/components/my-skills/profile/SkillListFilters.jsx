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

export default function SkillListFilters({ query, onChange }) {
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
        <label htmlFor={searchId}>Search skills</label>
        <div className="skill-profile__search">
          <Search size={17} aria-hidden="true" />
          <input
            ref={searchInput}
            id={searchId}
            type="search"
            placeholder="Search by skill name"
            value={query.search}
            onChange={event => onChange('search', event.target.value)}
          />
          {query.search && (
            <button type="button" aria-label="Clear search" title="Clear search" onClick={clearSearch}>
              <X size={17} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      {controls.map(({ name, label, allLabel, options }) => {
        const Icon = name === 'category' ? SelectedCategoryIcon : null

        return (
          <label key={name} className="skill-profile__field">
            {label}
            <span className="skill-profile__filter-select">
              {Icon && <Icon size={15} aria-hidden="true" />}
              <select name={name} value={query[name]} onChange={event => onChange(name, event.target.value)}>
                <option value="">{allLabel}</option>
                {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </select>
            </span>
          </label>
        )
      })}
    </div>
  )
}
