import { useId, useLayoutEffect, useRef } from 'react'
import { ArrowRight, BriefcaseBusiness, CircleArrowUp, Sparkles, X } from 'lucide-react'

export function CareerMatchBadge({ percentage }) {
  if (percentage === undefined) return null
  return <span className="career-test-results-match-badge">{percentage}% Match</span>
}

function isBackdropPoint(event) {
  if (event.target !== event.currentTarget) return false
  const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
  return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom
}

export default function CareerRecommendationDetails({ recommendation, trigger, onDismiss, canExplore = false, onExplore }) {
  const titleId = useId()
  const unavailableId = useId()
  const exploring = useRef(false)
  const exploreRef = useRef(null)
  const dialogRef = useRef(null)
  const closeRef = useRef(null)
  const footerRef = useRef(null)
  const backdropPress = useRef(false)
  const { title, shortDescription, matchPercentage, explanations, relevantSkills, developmentAreas } = recommendation

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    const fallback = dialog.closest('.career-test-results-dashboard')?.querySelector('h1')
    dialog.showModal()
    closeRef.current.focus({ preventScroll: true })

    return () => {
      dialog.close()
      queueMicrotask(() => {
        if (dialog.open || (document.activeElement !== document.body && document.activeElement !== trigger)) return
        const target = trigger.isConnected ? trigger : fallback
        if (target?.isConnected) target.focus({ preventScroll: true })
      })
    }
  }, [trigger])

  function dismiss() {
    exploring.current = true
    onDismiss()
  }

  function containTab(event) {
    if (event.key !== 'Tab') return
    const first = closeRef.current
    const last = canExplore ? exploreRef.current : footerRef.current
    if ((event.shiftKey && event.target === first) || (!event.shiftKey && event.target === last)) {
      event.preventDefault()
      const target = event.shiftKey ? last : first
      target.focus({ preventScroll: true })
    }
  }

  return (
    <dialog
      className="career-test-recommendation-dialog"
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); dismiss() }}
      onKeyDown={containTab}
      onPointerDown={event => { backdropPress.current = isBackdropPoint(event) }}
      onClick={event => {
        if (backdropPress.current && isBackdropPoint(event)) dismiss()
        backdropPress.current = false
      }}
    >
      <div className="career-test-recommendation-dialog-layout">
        <header>
          <h2 id={titleId}>Career Recommendation Details</h2>
          <button type="button" ref={closeRef} aria-label="Close career recommendation details" onClick={dismiss}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="career-test-recommendation-dialog-content" role="region" aria-label="Career information" tabIndex={0}>
          <div className="career-test-recommendation-dialog-career">
            <BriefcaseBusiness size={18} aria-hidden="true" />
            <div className="career-test-results-career-heading">
              <h3 dir="auto">{title}</h3>
              <CareerMatchBadge percentage={matchPercentage} />
            </div>
          </div>
          <section>
            <h4>Career Overview</h4>
            <p dir="auto">{shortDescription ?? 'A career overview is not available yet.'}</p>
          </section>
          <section className="career-test-recommendation-explanations">
            <h4><Sparkles size={16} aria-hidden="true" /> Why This Career Matches You</h4>
            {explanations?.length ? (
              <ul role="list">
                {explanations.map((entry, index) => <li key={index} dir="auto">{entry}</li>)}
              </ul>
            ) : <p>A personalized explanation is not available yet.</p>}
          </section>
          <section>
            <h4>Relevant Skills</h4>
            {relevantSkills?.length ? (
              <ul className="career-test-recommendation-skills" role="list">
                {relevantSkills.map((skill, index) => <li key={index} dir="auto">{skill}</li>)}
              </ul>
            ) : <p>Relevant skills are not available yet.</p>}
          </section>
          <section>
            <h4>Development Areas</h4>
            {developmentAreas?.length ? (
              <ul className="career-test-recommendation-development" role="list">
                {developmentAreas.map((area, index) => (
                  <li key={index}><CircleArrowUp size={15} aria-hidden="true" /><span dir="auto">{area}</span></li>
                ))}
              </ul>
            ) : <p>Development areas are not available yet.</p>}
          </section>
        </div>
        <footer className="career-test-recommendation-actions">
          <button className="career-test-completion-button" type="button" ref={footerRef} onClick={dismiss}>Close</button>
          <button
            className="career-test-completion-button career-test-recommendation-explore"
            type="button"
            ref={exploreRef}
            disabled={!canExplore}
            aria-describedby={!canExplore ? unavailableId : undefined}
            onClick={() => {
              if (exploring.current || !dialogRef.current?.open || !canExplore) return
              exploring.current = true
              if (!onExplore()) exploring.current = false
            }}
          >
            Explore Career <ArrowRight size={16} aria-hidden="true" />
          </button>
          {!canExplore && <p id={unavailableId}>Career details are not available yet.</p>}
        </footer>
      </div>
    </dialog>
  )
}
