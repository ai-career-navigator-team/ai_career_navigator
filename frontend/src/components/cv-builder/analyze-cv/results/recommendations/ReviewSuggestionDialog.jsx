import { useId, useState } from 'react'
import { CVDialog } from '../../../my-cvs/CVManagementDialog'
import { editableFields, hasText } from '../../recommendations/recommendationValidation'
import { findingPriorities } from '../../analysisResultValidation'

export default function ReviewSuggestionDialog({ record, sections, notice, onClose, onDirty, onCopy, status,
  eligible, onApply, application, onSave, simulated }) {
  const id = useId()
  const [text, setText] = useState(record.suggested)
  const [confirmed, setConfirmed] = useState(false)
  const limit = editableFields[record.target?.field]
  const valid = hasText(text) && (!limit || text.length <= limit)
  const dirty = text !== record.suggested
  const unavailable = record.applicability === 'structured' && !eligible

  function edit(value) {
    setText(value)
    setConfirmed(false)
    onDirty(value !== record.suggested)
  }

  function close() {
    if (!dirty || window.confirm('Discard your unconfirmed suggestion edits?')) onClose()
  }

  return (
    <CVDialog label="Review Suggestion" className="analysis-review-dialog" onClose={close} canClose={false}>
      <div onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); close() } }}>
        <h2>Review Suggestion</h2>
        <p>Review and personalize your improvement.</p>
        <h3 dir="auto">{record.title}</h3>
        {sections && <p dir="auto">{sections}</p>}
        {record.priority && <span className="analysis-feedback-priority" data-priority={record.priority}>
          {findingPriorities[record.priority]} priority
        </span>}
        {record.original && <div className="analysis-recommendation-before">
          <h4>Original Text</h4><p dir="auto">{record.original}</p>
        </div>}
        <label htmlFor={id}>Suggested Text</label>
        <textarea id={id} autoFocus dir="auto" rows={5} value={text} aria-invalid={!valid}
          aria-describedby={id + '-validation'} onChange={event => edit(event.target.value)} />
        <p id={id + '-validation'} role="status">{!valid ? !hasText(text) ? 'Enter suggested text.' :
          'Suggested text exceeds the field limit.' : limit ? text.length + ' / ' + limit + ' characters' : ''}</p>
        <h4>Why this improvement?</h4><p dir="auto">{record.explanation}</p>
        <p>{notice}</p>
        {simulated && <p>Application changes only the isolated synthetic CV in memory.</p>}
        {record.applicability === 'unsupported' && <p>This suggestion can be copied for manual use.</p>}
        {unavailable && <div><strong>Unable to apply suggestion</strong>
          <p>The suggestion no longer matches the editable document or cannot be safely applied.</p></div>}
        {eligible && <label className="analysis-review-confirmation">
          <input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
          I have reviewed the suggested text and confirmed its accuracy.
        </label>}
        <div className="analysis-recommendation-actions">
          <button type="button" className="analyze-cv-button" onClick={() => edit(record.suggested)}>Reset</button>
          <button type="button" className="analyze-cv-button" onClick={close}>Cancel</button>
          <button type="button" className="analyze-cv-button" disabled={!hasText(text)} onClick={() => onCopy(text)}>Copy</button>
          {onSave && <button type="button" className="analyze-cv-button" disabled={!valid}
            onClick={() => onSave(text)}>Save to Saved Suggestions</button>}
          {application && record.applicability === 'structured' && <button type="button" className="analyze-cv-button"
            disabled={!eligible || !valid || !confirmed} onClick={() => onApply(text, confirmed)}>Apply Suggestion</button>}
        </div>
        <p role="status">{status}</p>
      </div>
    </CVDialog>
  )
}
