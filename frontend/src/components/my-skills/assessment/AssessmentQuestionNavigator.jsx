import { Check, Circle, Flag, SkipForward } from 'lucide-react'

const indicators = {
  answered: { Icon: Check, label: 'Answered' },
  unanswered: { Icon: Circle, label: 'Unanswered' },
  skipped: { Icon: SkipForward, label: 'Skipped' },
}

export default function AssessmentQuestionNavigator({ questions, disabled, onJump }) {
  return (
    <fieldset>
      <legend>Question Navigator</legend>
      <ul className="skill-assessment__navigator-key" aria-label="Question status key">
        {Object.values(indicators).map(({ Icon, label }) => (
          <li key={label}><Icon size={15} aria-hidden="true" /> {label}</li>
        ))}
        <li><Flag size={15} aria-hidden="true" /> Marked for review</li>
      </ul>
      <div className="skill-assessment__navigator">
        {questions.map(({ id, status, current, flagged }, index) => {
          const { Icon, label } = indicators[status]
          const name = [`Question ${index + 1}`, label, flagged && 'Marked for review'].filter(Boolean).join(', ')
          return (
            <button
              type="button" className="skill-assessment__navigator-question" key={id} disabled={disabled}
              aria-label={name} aria-current={current ? 'step' : undefined} onClick={() => onJump(id)}
            >
              <span>{index + 1}</span>
              <span className="skill-assessment__navigator-icons" aria-hidden="true">
                <Icon size={14} />
                {flagged && <Flag size={14} />}
              </span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
