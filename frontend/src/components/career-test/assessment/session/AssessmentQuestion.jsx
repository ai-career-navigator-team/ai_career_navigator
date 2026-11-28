import { useId } from 'react'
import { questionInputTypes } from '../../../../services/assessment/assessmentData'
import AssessmentAnswerOption from './AssessmentAnswerOption'
import AssessmentWrittenResponse from './AssessmentWrittenResponse'

export default function AssessmentQuestion({ number, question, headingRef, isPreview, answer, onAnswerChange }) {
  const labelId = useId()
  const instructionId = `${labelId}-instruction`
  const previewId = `${labelId}-preview`
  const inputType = questionInputTypes.get(question.type)
  const isWritten = question.type === 'open_ended'
  const selectedOptionIds = answer ?? []
  const defaultInstruction = isWritten
    ? 'Write your response in your own words.'
    : 'Choose the option that best describes you.'

  function changeOption(optionId, checked) {
    if (inputType === 'radio') {
      if (checked) onAnswerChange([optionId])
      return
    }

    onAnswerChange(checked
      ? [...selectedOptionIds, optionId]
      : selectedOptionIds.filter(id => id !== optionId))
  }

  return (
    <fieldset
      className="career-test-session-question"
      aria-describedby={isPreview ? `${previewId} ${instructionId}` : instructionId}
    >
      <legend ref={headingRef} tabIndex={-1}>
        <span>Question {number}</span>
        {question.statement}
      </legend>
      {isPreview && (
        <p id={previewId} className="career-test-session-preview">
          Preview question. Assessment completion is stored locally.
        </p>
      )}
      <p id={instructionId}>
        {question.instructions ?? defaultInstruction}
      </p>
      {isWritten ? (
        <AssessmentWrittenResponse
          value={answer ?? ''}
          maxLength={question.maxResponseLength}
          instructionId={instructionId}
          onChange={onAnswerChange}
        />
      ) : (
        <div className="career-test-session-options">
          {question.options.map(option => (
            <AssessmentAnswerOption
              key={option.id}
              name={labelId}
              option={option}
              type={inputType}
              checked={selectedOptionIds.includes(option.id)}
              onChange={checked => changeOption(option.id, checked)}
            />
          ))}
        </div>
      )}
    </fieldset>
  )
}
