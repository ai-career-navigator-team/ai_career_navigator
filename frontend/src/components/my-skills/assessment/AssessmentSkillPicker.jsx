import { useLocale } from '../../../lib/locale'
import { Search } from 'lucide-react'
import { useId, useState } from 'react'
import { DEFAULT_SKILL_QUERY, selectVisibleSkills } from '../profile/skillListQuery.js'
import AssessmentSkillDetails from './AssessmentSkillDetails'

function AssessmentSkillOption({ skill, groupName, selected, onSelect }) {
  const id = useId()

  return (
    <label className="skill-assessment__option">
      <input
        type="radio"
        name={groupName}
        value={skill.id}
        checked={selected}
        onChange={() => onSelect(skill.id)}
        aria-labelledby={`${id}-name`}
        aria-describedby={`${id}-details`}
      />
      <span className="skill-assessment__option-content">
        <strong id={`${id}-name`}>{skill.name}</strong>
        <AssessmentSkillDetails skill={skill} id={`${id}-details`} />
      </span>
    </label>
  )
}

export default function AssessmentSkillPicker({ skills, selectedId, onSelect, searchInput }) {
  const { t } = useLocale()
  const id = useId()
  const [search, setSearch] = useState('')
  const visibleSkills = selectVisibleSkills(skills, { ...DEFAULT_SKILL_QUERY, search })

  function clearSearch() {
    setSearch('')
    searchInput.current?.focus()
  }

  return (
    <fieldset className="skill-assessment__picker">
      <legend>Select a Skill</legend>
      <div className="skill-assessment__search">
        <label className="skill-profile__field">
          Search skills by name
          <span className="skill-profile__search">
            <Search size={16} aria-hidden="true" />
            <input ref={searchInput} type="search" value={search} onChange={event => setSearch(event.target.value)} />
          </span>
        </label>
        <button type="button" onClick={clearSearch} disabled={!search}>{t('Clear search','清除搜索')}</button>
      </div>
      <p className="skill-assessment__search-status" role="status">
        {visibleSkills.length
          ? `${visibleSkills.length} ${visibleSkills.length === 1 ? 'skill' : 'skills'} available`
          : 'No skills match your search.'}
      </p>
      <div className="skill-assessment__options">
        {visibleSkills.map(skill => (
          <AssessmentSkillOption key={skill.id} skill={skill} groupName={id} selected={selectedId === skill.id} onSelect={onSelect} />
        ))}
      </div>
    </fieldset>
  )
}
