import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { getMatchLevel } from './careerMatchUtils'

function getCompatibilityLabel(career, source) {
  const score = career.demoCompatibilityPercent

  if (!getMatchLevel(score)) return 'Compatibility unavailable'
  return `${score}%${source === 'demonstration' ? ' · Demo' : ''}`
}

function CareerComparisonReviewDialog({ careers, source, onClose }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    const previousFocus = document.activeElement

    if (!dialog.open) dialog.showModal()

    return () => {
      if (dialog.open) dialog.close()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus()
      }
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="career-comparison-review"
      aria-labelledby="career-comparison-review-title"
      aria-describedby="career-comparison-review-description"
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onClose()
        }
      }}
      onCancel={event => {
        event.preventDefault()
        onClose()
      }}
    >
      <header className="career-comparison-review__header">
        <div>
          <h2 id="career-comparison-review-title">Selected Careers</h2>
          <p>{careers.length} careers selected for review</p>
        </div>
        <button
          type="button"
          className="career-comparison-review__close"
          aria-label="Close comparison review"
          onClick={onClose}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </header>

      <div className="career-comparison-review__content">
        <ul>
          {careers.map(career => (
            <li key={career.id}>
              <div>
                <h3>{career.name}</h3>
                <p>{career.category}</p>
              </div>
              <span>{getCompatibilityLabel(career, source)}</span>
            </li>
          ))}
        </ul>

        <p id="career-comparison-review-description">
          This selection review uses only the available career data. Advanced
          comparison is planned for a future release; no personalized results or
          additional career data are generated here.
        </p>
      </div>

      <footer className="career-comparison-review__footer">
        <button type="button" onClick={onClose}>Close</button>
      </footer>
    </dialog>
  )
}

export default CareerComparisonReviewDialog
