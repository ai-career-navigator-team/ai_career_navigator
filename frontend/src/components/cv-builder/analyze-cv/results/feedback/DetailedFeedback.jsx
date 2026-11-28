import { useId, useState } from 'react'
import { findingTypes } from '../../analysisScoreCatalog'
import FeedbackCard from './FeedbackCard'

const emptyMessages = {
  strength: ['No strengths identified', 'No strengths were identified in the completed checks.'],
  improvement: ['No improvements identified', 'No improvement opportunities were identified in the completed checks.'],
  critical: ['No critical issues found', 'No critical issues were identified in the completed checks.']
}
const partialMessage = ['Partial feedback available', 'Some findings are available, but the evaluation is incomplete.']
const unavailableMessage = ['Feedback unavailable', 'Detailed feedback is not available for this evaluation.']

function FeedbackMessage({ message }) {
  return <div className="analysis-feedback-message"><h3>{message[0]}</h3><p>{message[1]}</p></div>
}

export default function DetailedFeedback({ findings, counts, active, onChange, tabRefs, findingRefs }) {
  const id = useId()
  const [expanded, setExpanded] = useState(() => new Set())
  const records = findings?.records ?? []
  const partial = findings?.status === 'incomplete' && records.length > 0

  function handleKey(event, index) {
    const length = findingTypes.length
    const next = {
      ArrowLeft: (index + length - 1) % length,
      ArrowRight: (index + 1) % length,
      Home: 0,
      End: length - 1
    }[event.key]
    if (typeof next !== 'number') return
    event.preventDefault()
    const tab = findingTypes[next].id
    onChange(tab)
    tabRefs.current[tab]?.focus()
  }

  function toggle(findingId) {
    setExpanded(previous => {
      const next = new Set(previous)
      if (next.has(findingId)) next.delete(findingId)
      else next.add(findingId)
      return next
    })
  }

  return (
    <section className="analysis-feedback" aria-labelledby={id + '-heading'}>
      <h2 id={id + '-heading'}>Detailed Feedback</h2>
      <p>Understand what's working and what needs improvement.</p>
      <div className="analysis-feedback-tabs" role="tablist" aria-labelledby={id + '-heading'}>
        {findingTypes.map(({ id: type, label }, index) => (
          <button key={type} ref={element => { tabRefs.current[type] = element }}
            type="button" role="tab" id={id + '-tab-' + type} aria-controls={id + '-panel-' + type}
            aria-selected={active === type} tabIndex={active === type ? 0 : -1}
            onClick={() => onChange(type)} onKeyDown={event => handleKey(event, index)}>
            {label}{counts && <span>{counts[type]}</span>}
          </button>
        ))}
      </div>
      {findingTypes.map(({ id: type }) => {
        const visible = records.filter(item => item.type === type)
        return (
          <div key={type} role="tabpanel" id={id + '-panel-' + type} aria-labelledby={id + '-tab-' + type}
            hidden={active !== type} tabIndex={0}>
            {active === type && <>
              {partial && <FeedbackMessage message={partialMessage} />}
              {visible.length ? visible.map(item => <FeedbackCard key={item.id} finding={item}
                expanded={expanded.has(item.id)} onToggle={() => toggle(item.id)}
                triggerRef={element => {
                  if (element) findingRefs.current.set(item.id, element)
                  else findingRefs.current.delete(item.id)
                }} />)
                : !partial && <FeedbackMessage message={counts ? emptyMessages[type] : unavailableMessage} />}
            </>}
          </div>
        )
      })}
    </section>
  )
}
