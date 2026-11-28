import { Search, X } from 'lucide-react'
import { useId, useRef } from 'react'
import { SKILL_CATEGORIES, SKILL_PROFICIENCY_LEVELS } from './skillModel.js'

const controls = [
  { name: 'category', label: 'Category', allLabel: 'All Skills', options: SKILL_CATEGORIES.map(value => [value, value]) },
  { name: 'proficiency', label: 'Proficiency', allLabel: 'All Levels', options: SKILL_PROFICIENCY_LEVELS.map(value => [value, value]) },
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
      {controls.map(({ name, label, allLabel, options }) => (
        <label key={name} className="skill-profile__field">
          {label}
          <select name={name} value={query[name]} onChange={event => onChange(name, event.target.value)}>
            <option value="">{allLabel}</option>
            {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </select>
        </label>
      ))}
    </div>
  )
}
