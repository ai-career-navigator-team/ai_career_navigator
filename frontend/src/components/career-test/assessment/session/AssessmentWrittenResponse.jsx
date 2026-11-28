import { useId } from 'react'
import { defaultMaxResponseLength } from '../../../../services/assessment/assessmentData'

export default function AssessmentWrittenResponse({ value, maxLength = defaultMaxResponseLength, instructionId, onChange }) {
  const id = useId()
  const countId = `${id}-count`
  const words = value.trim().match(/\S+/gu)?.length ?? 0

  return (
    <div className="career-test-session-written">
      <label htmlFor={id}>Written response</label>
      <textarea
        id={id}
        value={value}
        maxLength={maxLength}
        placeholder="Write your answer here..."
        aria-describedby={[instructionId, countId].filter(Boolean).join(' ')}
        onChange={event => onChange(event.target.value)}
      />
      <div id={countId} className="career-test-session-written-count">
        <span>{words} {words === 1 ? 'word' : 'words'}</span>
        <span>{value.length} / {maxLength} characters</span>
      </div>
    </div>
  )
}
