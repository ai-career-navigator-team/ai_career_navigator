import { useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { skillProfilePath } from '../mySkillsSections.js'
import AssessmentSkillDetails from './AssessmentSkillDetails'
import AssessmentSkillPicker from './AssessmentSkillPicker'

export default function AssessmentStart({ skills }) {
  const id = useId()
  const searchInput = useRef(null)
  const [selectedId, setSelectedId] = useState(null)
  const [selectionUnavailable, setSelectionUnavailable] = useState(false)
  const selectedSkill = skills?.find(skill => skill.id === selectedId)

  if (skills && selectedId !== null && !selectedSkill) {
    setSelectedId(null)
    setSelectionUnavailable(true)
  }

  function selectSkill(skillId) {
    setSelectedId(skillId)
    setSelectionUnavailable(false)
  }

  function clearSelection() {
    searchInput.current?.focus()
    selectSkill(null)
  }

  return (
    <section className="skill-profile__panel skill-assessment__start" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Start Assessment</h2>
      <p>Choose a skill from your profile to assess your proficiency.</p>

      {skills?.length > 0 && (
        <AssessmentSkillPicker skills={skills} selectedId={selectedId} onSelect={selectSkill} searchInput={searchInput} />
      )}
      {skills?.length === 0 && (
        <Link className="skill-profile__back" to={skillProfilePath}>Add a skill in My Skill Profile</Link>
      )}
      {selectionUnavailable && <p role="status">The selected skill is no longer available.</p>}
      {selectedSkill && (
        <section className="skill-assessment__selection" aria-labelledby={`${id}-selection`}>
          <div>
            <h3 id={`${id}-selection`}>Selected skill</h3>
            <strong>{selectedSkill.name}</strong>
            <AssessmentSkillDetails skill={selectedSkill} />
          </div>
          <button type="button" onClick={clearSelection}>Clear selection</button>
        </section>
      )}
      <button type="button" disabled aria-describedby={`${id}-availability`}>Continue to Setup</button>
      <p id={`${id}-availability`}>Assessment setup is currently unavailable.</p>
    </section>
  )
}
