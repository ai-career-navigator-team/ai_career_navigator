import { ListChecks, Plus, Search } from 'lucide-react'
import { useId } from 'react'
import SkillCard from './SkillCard'

/** @param {{ skills: readonly import('./skillModel.js').Skill[], onAddSkill: import('react').MouseEventHandler<HTMLButtonElement> }} props */
export default function SkillList({ skills, onAddSkill }) {
  const titleId = useId()

  return (
    <section className="skill-profile__panel" aria-labelledby={titleId}>
      <div className="skill-profile__list-heading">
        <h2 id={titleId}>My Skills</h2>
        <button className="skill-profile__add" type="button" aria-haspopup="dialog" onClick={onAddSkill}>
          <Plus size={17} aria-hidden="true" />
          Add Skill
        </button>
      </div>

      <div className="skill-profile__filters">
        <label className="skill-profile__field">
          Search skills
          <span className="skill-profile__search">
            <Search size={17} aria-hidden="true" />
            <input type="search" placeholder="Search by skill name" disabled />
          </span>
        </label>
        <label className="skill-profile__field">
          Category
          <select disabled>
            <option>All categories</option>
          </select>
        </label>
      </div>

      {skills.length > 0 ? (
        <ul className="skill-profile__skill-list" aria-labelledby={titleId} role="list">
          {skills.map(skill => <SkillCard key={skill.id} skill={skill} />)}
        </ul>
      ) : (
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
