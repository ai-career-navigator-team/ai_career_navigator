import { ArrowLeft, ArrowRight, Save } from 'lucide-react'

export default function AssessmentSessionNavigation({ isFirst, isLast, onPrevious, onNext, onValidate, onSaveExit }) {
  return (
    <footer className="career-test-session-navigation">
      <button type="button" disabled={isFirst} onClick={onPrevious}>
        <ArrowLeft aria-hidden="true" /> Previous
      </button>
      <button type="button" onClick={onSaveExit} aria-haspopup="dialog"><Save aria-hidden="true" /> Save &amp; Exit</button>
      <button type="button" onClick={isLast ? onValidate : onNext}>
        {isLast ? 'Submit' : 'Next'} <ArrowRight aria-hidden="true" />
      </button>
    </footer>
  )
}
