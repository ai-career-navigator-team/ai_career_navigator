export default function AssessmentAnswerOption({ name, option, type, checked, onChange }) {
  return (
    <label className="career-test-session-option">
      <input
        type={type}
        name={name}
        value={option.id}
        checked={checked}
        onChange={event => onChange(event.target.checked)}
      />
      {option.label}
    </label>
  )
}
