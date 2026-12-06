import { useId, useState } from 'react'
import { ASSESSMENT_QUESTION_KINDS, measureAssessmentResponse } from './assessmentQuestionModel.js'

export default function AssessmentQuestion({ question, answer, onAnswer, preview, headingRef, readOnly, submitted = false }) {
  const questionId = useId()
  const choice = Boolean(question.options)

  return (
    <section className="skill-profile__panel skill-assessment__setup" aria-labelledby={questionId}>
      <div className="skill-assessment__question-meta">
        <span>{ASSESSMENT_QUESTION_KINDS[question.kind]}</span>
        {preview && <span>Development fixture</span>}
      </div>
      {question.scenario && (
        <div className="skill-assessment__question-context">
          <h2>Professional scenario</h2>
          <p>{question.scenario.description}</p>
          <p>{question.scenario.context}</p>
        </div>
      )}
      <h2 id={questionId} ref={headingRef} tabIndex={-1} className="skill-assessment__session-heading">{question.prompt}</h2>
      {question.instructions && <p>{question.instructions}</p>}
      {question.exercise && <ExerciseDetails exercise={question.exercise} />}
      {submitted ? <SubmittedAnswer question={question} answer={answer} /> : choice
        ? <ChoiceAnswer readOnly={readOnly} question={question} answer={answer} onAnswer={onAnswer} />
        : <TextAnswer readOnly={readOnly} question={question} answer={answer} onAnswer={onAnswer} />}
    </section>
  )
}

function SubmittedAnswer({ question, answer }) {
  const selectedIds = answer?.selectedOptionIds ?? [answer?.selectedOptionId]
  return (
    <div className="skill-assessment__question-context">
      <h3>Your submitted answer</h3>
      {!answer && <p>No answer was submitted.</p>}
      {question.options ? (
        <ul>
          {question.options.map(({ id, label }) => (
            <li key={id}>{label}{selectedIds.includes(id) && <strong> · Selected</strong>}</li>
          ))}
        </ul>
      ) : answer && <p className="skill-assessment__submitted-text">{answer.response}</p>}
    </div>
  )
}

function ChoiceAnswer({ question, answer, onAnswer, readOnly }) {
  const group = useId()
  const multiple = question.kind === 'multiple-choice'
  const selectedIds = multiple ? answer?.selectedOptionIds ?? [] : []

  return (
    <fieldset className="skill-assessment__options" disabled={readOnly}>
      <legend>Your answer</legend>
      {question.options.map(option => (
        <label className="skill-assessment__option" key={option.id}>
          <input
            type={multiple ? 'checkbox' : 'radio'}
            name={group}
            value={option.id}
            checked={multiple ? selectedIds.includes(option.id) : answer?.selectedOptionId === option.id}
            onChange={event => {
              if (!multiple) onAnswer(option.id)
              else if (event.target.checked) onAnswer([...selectedIds, option.id])
              else onAnswer(selectedIds.filter(id => id !== option.id))
            }}
          />
          {option.label}
        </label>
      ))}
      {multiple
        ? <p role="status" className="skill-assessment__details">{selectedIds.length} selected</p>
        : <button
            type="button" className="skill-profile__back skill-assessment__clear-answer"
            disabled={!answer} onClick={() => onAnswer(null)}
          >Clear answer</button>}
    </fieldset>
  )
}

function ExerciseDetails({ exercise }) {
  return (
    <div className="skill-assessment__question-context">
      <h3>Task requirements</h3>
      <ul>{exercise.requirements.map((item, index) => <li key={index}>{item}</li>)}</ul>
      {exercise.examples.length > 0 && (
        <>
          <h3>Examples</h3>
          <ul>{exercise.examples.map((item, index) => <li key={index}>{item}</li>)}</ul>
        </>
      )}
      <h3>Expected deliverables</h3>
      <ul>{exercise.deliverables.map((item, index) => <li key={index}>{item}</li>)}</ul>
    </div>
  )
}

function TextAnswer({ question, answer, onAnswer, readOnly }) {
  const [response, setResponse] = useState(answer?.response ?? '')
  const [error, setError] = useState(null)
  const id = useId()
  const { words, characters } = measureAssessmentResponse(response)
  const { maxWords, maxCharacters } = question.constraints ?? {}
  const preserveFormatting = question.exercise?.preserveFormatting === true

  function change(event) {
    const next = event.target.value
    const validationError = onAnswer(next)
    setError(validationError)
    if (!validationError) setResponse(next)
  }

  return (
    <div className="skill-assessment__text-answer">
      <label htmlFor={id}>{question.exercise ? 'Your solution' : 'Your answer'}</label>
      <textarea
        id={id}
        className={preserveFormatting ? 'skill-assessment__formatted-response' : undefined}
        rows={5}
        readOnly={readOnly}
        value={response}
        onChange={change}
        spellCheck={!preserveFormatting}
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-counts${error ? ` ${id}-error` : ''}`}
      />
      <p id={`${id}-counts`} className="skill-assessment__details">
        <span>{words}{maxWords ? ` / ${maxWords}` : ''} words</span>
        <span>{characters}{maxCharacters ? ` / ${maxCharacters}` : ''} characters</span>
      </p>
      {error && <p id={`${id}-error`} className="skill-assessment__answer-error" role="alert">{error}</p>}
    </div>
  )
}
