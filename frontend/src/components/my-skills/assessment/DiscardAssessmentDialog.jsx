import AssessmentConfirmationDialog from './AssessmentConfirmationDialog'

export default function DiscardAssessmentDialog({ selected, busy, error, discard, cancel }) {
  if (!selected) return null
  return (
    <AssessmentConfirmationDialog title="Discard Assessment" busy={busy} onCancel={cancel}>
      <p>Discard {selected.skill ? `the incomplete assessment for ${selected.skill.name}` : 'this incomplete assessment'}? Its saved answers and progress will be permanently removed.</p>
      {error && <p role="alert">{error}</p>}
      <button type="button" className="skill-assessment__continue" disabled={busy} onClick={discard}>
        {busy ? 'Discarding…' : 'Discard saved assessment'}
      </button>
    </AssessmentConfirmationDialog>
  )
}
