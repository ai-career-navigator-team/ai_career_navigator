import { useId } from 'react'
import { getAssessmentType } from './assessmentConfiguration.js'

export default function AssessmentConfigurationSummary({ skill, configuration }) {
  const id = useId()
  const type = getAssessmentType(configuration.type)
  const summary = [
    ['Selected skill', skill.name],
    ['Assessment type', type.label],
    ['Difficulty', configuration.difficulty],
    ['Number of questions', configuration.questionCount],
    ['Estimated duration', `About ${configuration.estimatedMinutes} minutes`],
  ]

  return (
    <section className="skill-profile__panel skill-assessment__setup" aria-labelledby={id}>
      <h2 id={id}>Assessment Summary</h2>
      <dl className="skill-assessment__summary" aria-live="polite">
        {summary.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="skill-assessment__details">
        Planning estimate based on {type.minutesPerQuestion} {type.minutesPerQuestion === 1 ? 'minute' : 'minutes'} per question,
        rounded up to a whole minute.
      </p>
    </section>
  )
}
