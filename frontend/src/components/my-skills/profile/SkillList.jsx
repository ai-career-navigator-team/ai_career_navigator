import { ListChecks, Plus, Search } from 'lucide-react'
import { useId, useState } from 'react'
import SkillCard from './SkillCard'
import SkillListFilters from './SkillListFilters'
import { DEFAULT_SKILL_QUERY, selectVisibleSkills } from './skillListQuery.js'

export default function SkillList({ skills, addButtonRef, onAddSkill, onEditSkill, onRemoveSkill, assessmentActions, readOnly }) {
  const titleId = useId()
  const [query, setQuery] = useState(DEFAULT_SKILL_QUERY)
  const visibleSkills = selectVisibleSkills(skills, query)
  const count = visibleSkills.length

  function updateQuery(field, value) {
    setQuery(current => ({ ...current, [field]: value }))
  }

  return (
    <section className="skill-profile__panel" aria-labelledby={titleId}>
      <div className="skill-profile__list-heading">
        <h2 id={titleId}>My Skills</h2>
        {!readOnly && <button ref={addButtonRef} className="skill-profile__add" type="button" aria-haspopup="dialog" onClick={onAddSkill}>
          <Plus size={17} aria-hidden="true" />
          Add Skill
        </button>}
      </div>

      <SkillListFilters query={query} onChange={updateQuery} />
      <div className="skill-profile__results">
        <p role="status">{count} matching {count === 1 ? 'skill' : 'skills'}</p>
        <button type="button" onClick={() => setQuery(DEFAULT_SKILL_QUERY)}>
          Clear Filters
        </button>
      </div>

      {count > 0 && (
        <ul className="skill-profile__skill-list" aria-labelledby={titleId} role="list">
          {visibleSkills.map(skill => (
            <SkillCard key={skill.id} skill={skill} onEdit={onEditSkill} onRemove={onRemoveSkill}
              assessmentActions={assessmentActions} readOnly={readOnly} />
          ))}
        </ul>
      )}
      {skills.length > 0 && count === 0 && (
        <div className="skill-profile__empty skill-profile__no-results">
          <span className="skill-profile__icon">
            <Search size={24} aria-hidden="true" />
          </span>
          <h3>No matching skills</h3>
          <p>Try a different search or clear your filters.</p>
        </div>
      )}
      {skills.length === 0 && (
        <table className="skill-profile__table" aria-labelledby={titleId}>
          <thead>
            <tr>
              <th scope="col">Skill</th>
              <th scope="col">Proficiency</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={3}>
                <div className="skill-profile__empty">
                  <span className="skill-profile__icon">
                    <ListChecks size={24} aria-hidden="true" />
                  </span>
                  <h3>No skills added yet</h3>
                  <p>Your skills and proficiency levels will appear here.</p>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      )}
    </section>
  )
}
