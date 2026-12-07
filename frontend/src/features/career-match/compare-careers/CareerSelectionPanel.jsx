import { useRef, useState } from 'react'
import { ArrowLeftRight, BriefcaseBusiness, PlusCircle, Trash2 } from 'lucide-react'
import CareerSelectionDialog from './CareerSelectionDialog'
import { createEmptyCareerSlots, selectCareerForSlot, removeCareerFromSlot, clearCareerSelection, getCareerSlotDetails, getExcludedCareerIds, getCareerSelectionState } from './careerSelectionModel.js'

export default function CareerSelectionPanel() {
  const [slots, setSlots] = useState(createEmptyCareerSlots)
  const [activeSlot, setActiveSlot] = useState(null)
  const [announcement, setAnnouncement] = useState('')
  const [request, setRequest] = useState(null)
  const buttons = useRef({})
  const selection = getCareerSelectionState(slots)
  function update(next, message) {
    setSlots(next)
    setRequest(null)
    setAnnouncement(message)
  }
  function select(careerId) {
    const result = selectCareerForSlot(slots, activeSlot, careerId)
    if (['added', 'replaced', 'unchanged'].includes(result.reason)) {
      update(result.slots, `Career ${activeSlot + 1} selection updated.`)
      setActiveSlot(null)
    } else setAnnouncement('This career cannot be selected.')
  }
  function remove(index) {
    update(removeCareerFromSlot(slots, index).slots, `Career ${index + 1} removed.`)
    requestAnimationFrame(() => buttons.current[index]?.focus())
  }
  function clear() {
    update(clearCareerSelection(), 'All career selections cleared.')
    requestAnimationFrame(() => buttons.current[0]?.focus())
  }
  return (
    <section className="compare-workspace__selection" aria-labelledby="compare-selection-title">
      <h2 id="compare-selection-title">Select careers to compare</h2>
      <p>Choose 2 or 3 careers to start your comparison.</p>
      <div className="compare-workspace__slots">
        {getCareerSlotDetails(slots).map(({ index, career }) => (
          <article key={index} className={`compare-workspace__slot${career ? ' career-slot-selected' : ''}`}>
            {career ? <BriefcaseBusiness size={32} aria-hidden="true" /> : <PlusCircle size={32} aria-hidden="true" />}
            {career && <span>Career {index + 1}</span>}
            <h3>{career ? career.name : `Career ${index + 1}`}</h3>
            <span>{career ? career.category : index === 2 ? 'Optional' : 'Required'}</span>
            {career && <p className="career-slot-description">{career.description}</p>}
            <div className="career-slot-actions">
              <button ref={element => { buttons.current[index] = element }} type="button" aria-label={career ? `Replace career ${index + 1}` : `Select career ${index + 1}`} onClick={() => setActiveSlot(index)}>{career ? 'Replace' : 'Select Career'}</button>
              {career && <button type="button" aria-label={`Remove ${career.name}`} onClick={() => remove(index)}>Remove</button>}
            </div>
          </article>
        ))}
      </div>
      <div className="compare-workspace__actions"><span>{selection.selectedCount} of 3 careers selected</span><div className="career-selection-actions">
        <button className="career-selection-clear" type="button" disabled={!selection.selectedCount} onClick={clear}><Trash2 size={17} aria-hidden="true" /> Clear All</button>
        <button className="compare-workspace__primary" type="button" disabled={!selection.canCompare} onClick={() => { if (selection.request) { setRequest(selection.request); setAnnouncement('Career selection is ready for comparison.') } }}><ArrowLeftRight size={20} aria-hidden="true" /> Compare Careers</button>
      </div></div>
      <p>{selection.canCompare ? 'Your career selection is ready.' : 'Select at least two different careers.'}</p>
      <div className="career-selection-announcement" role="status">{announcement}</div>
      {request && <div className="career-selection-preview"><h3>Comparison ready</h3><p>{request.careerIds.length} careers selected. The comparison engine is not available yet.</p><button type="button" onClick={() => setRequest(null)}>Continue Editing</button></div>}
      {activeSlot !== null && <CareerSelectionDialog key={activeSlot} slotIndex={activeSlot} selectedId={slots[activeSlot]} excludedIds={getExcludedCareerIds(slots, activeSlot)} onSelect={select} onClose={() => setActiveSlot(null)} />}
    </section>
  )
}
