import { ListChecks, Plus, Search } from 'lucide-react'

export default function SkillList({ skills }) {
  return (
    <section className="skill-profile__panel" aria-labelledby="skill-list-title">
      <div className="skill-profile__list-heading">
        <h2 id="skill-list-title">My Skills</h2>
        <button className="skill-profile__add" type="button" disabled>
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

      <table className="skill-profile__table" aria-labelledby="skill-list-title">
        <thead>
          <tr>
            <th scope="col">Skill</th>
            <th scope="col">Proficiency</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {skills.map(skill => (
            <tr key={skill.id}>
              <th scope="row">{skill.name}</th>
              <td>{skill.proficiency}</td>
              <td>
                <div className="skill-profile__actions">
                  <button type="button" disabled>Edit</button>
                  <button type="button" disabled>Remove</button>
                </div>
              </td>
            </tr>
          ))}
          {skills.length === 0 && (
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
          )}
        </tbody>
      </table>
    </section>
  )
}
