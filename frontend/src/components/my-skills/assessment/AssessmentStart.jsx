import { useLocale } from '../../../lib/locale'
import { useId, useRef } from 'react'
import { Link } from 'react-router-dom'
import { assessmentSetupSegment, skillProfilePath } from '../mySkillsSections.js'
import AssessmentSkillDetails from './AssessmentSkillDetails'
import AssessmentSkillPicker from './AssessmentSkillPicker'

export default function AssessmentStart({ skills, selectedSkill, selectSkill, selectionUnavailable }) {
  const { t } = useLocale()
  const id = useId()
  const searchInput = useRef(null)
  function clearSelection() {
    searchInput.current?.focus()
    selectSkill(null)
  }

  return (
    <section className="skill-profile__panel skill-assessment__start" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Start Assessment</h2>
      <p>Choose a skill from your profile to assess your proficiency.</p>

      {skills?.length > 0 && (
        <AssessmentSkillPicker skills={skills} selectedId={selectedSkill?.id} onSelect={selectSkill} searchInput={searchInput} />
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
      {selectedSkill ? (
        <Link
          className="skill-assessment__continue"
          to={{ pathname: assessmentSetupSegment, search: new URLSearchParams({ skillId: selectedSkill.id }).toString() }}
        >
          Continue to Setup
        </Link>
      ) : <button type="button" disabled>{t('Continue to Setup','继续设置')}</button>}
    </section>
  )
}
