import { useId } from 'react'
import { Link } from 'react-router-dom'
import { skillProfilePath } from '../mySkillsSections.js'

export default function AssessmentStart({ skills }) {
  const id = useId()

  return (
    <section className="skill-profile__panel skill-assessment__start" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Start Assessment</h2>
      <p>Choose a skill from your profile to assess your proficiency.</p>
      <div className="skill-assessment__controls">
        <label className="skill-profile__field">
          Select a Skill
          <select disabled aria-describedby={`${id}-availability`}>
            <option>Select a skill</option>
          </select>
        </label>
        <button type="button" disabled aria-describedby={`${id}-availability`}>Start Assessment</button>
      </div>
      <p id={`${id}-availability`}>Skill selection and assessments are currently unavailable.</p>
      {skills?.length === 0 && (
        <Link className="skill-profile__back" to={skillProfilePath}>Add a skill in My Skill Profile</Link>
      )}
    </section>
  )
}
