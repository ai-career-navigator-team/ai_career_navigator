import { BookOpen, Briefcase, Layers, Wrench } from 'lucide-react'
import { useId } from 'react'
import { ASSESSMENT_DIFFICULTIES, ASSESSMENT_QUESTION_COUNTS, ASSESSMENT_TYPES } from './assessmentConfiguration.js'

const typeIcons = {
  knowledge: BookOpen,
  practical: Wrench,
  scenario: Briefcase,
  mixed: Layers,
}

export default function AssessmentConfigurationFields({ configuration, onChange }) {
  const groupName = useId()

  return (
    <section className="skill-profile__panel skill-assessment__setup">
      <fieldset className="skill-assessment__picker">
        <legend>Assessment Type</legend>
        <div className="skill-assessment__options skill-assessment__types">
          {ASSESSMENT_TYPES.map(({ id, label, description }) => {
            const Icon = typeIcons[id]
            return (
              <label className="skill-assessment__option" key={id}>
                <input
                  type="radio"
                  name={groupName}
                  value={id}
                  checked={configuration.type === id}
                  onChange={() => onChange({ type: id })}
                  aria-labelledby={`${groupName}-${id}-label`}
                  aria-describedby={`${groupName}-${id}-description`}
                />
                <Icon size={20} aria-hidden="true" />
                <span>
                  <strong id={`${groupName}-${id}-label`}>{label}</strong>
                  <span id={`${groupName}-${id}-description`} className="skill-assessment__details">{description}</span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>
      <div className="skill-assessment__settings">
        <label className="skill-profile__field">
          Difficulty Level
          <select value={configuration.difficulty} onChange={event => onChange({ difficulty: event.target.value })}>
            {ASSESSMENT_DIFFICULTIES.map(level => <option key={level}>{level}</option>)}
          </select>
        </label>
        <label className="skill-profile__field">
          Number of Questions
          <select value={configuration.questionCount} onChange={event => onChange({ questionCount: Number(event.target.value) })}>
            {ASSESSMENT_QUESTION_COUNTS.map(count => <option key={count} value={count}>{count} questions</option>)}
          </select>
        </label>
      </div>
    </section>
  )
}
