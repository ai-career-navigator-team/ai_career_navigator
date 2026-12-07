import { useEffect, useRef, useState } from 'react'
import { BriefcaseBusiness, Search, X } from 'lucide-react'
import { DEMO_CAREER_CATALOG, getCareerCategories, searchCareerCatalog } from './careerCatalogModel.js'

export default function CareerSelectionDialog({ slotIndex, selectedId, excludedIds, onSelect, onClose }) {
  const ref = useRef(null)
  const searchRef = useRef(null)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const careers = searchCareerCatalog(DEMO_CAREER_CATALOG, { search, category, excludedIds })
  useEffect(() => {
    const dialog = ref.current
    const previous = document.activeElement
    dialog.showModal()
    searchRef.current?.focus()
    return () => {
      if (dialog.open) dialog.close()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [])
  function clearFilters() {
    setSearch('')
    setCategory('all')
    searchRef.current?.focus()
  }
  return (
    <dialog ref={ref} className="career-picker-dialog" aria-labelledby="career-picker-title" onCancel={event => { event.preventDefault(); onClose() }}>
      <header className="career-picker-header">
        <div><h2 id="career-picker-title">{selectedId ? 'Replace' : 'Select'} Career {slotIndex + 1}</h2><p>Explore careers and choose one to compare.</p></div>
        <button type="button" aria-label="Close career selection" onClick={onClose}><X size={22} aria-hidden="true" /></button>
      </header>
      <div className="career-picker-filters">
        <label>Search careers<span className="career-picker-search"><Search size={18} aria-hidden="true" /><input ref={searchRef} type="search" value={search} placeholder="Search by name or keyword..." onChange={event => setSearch(event.target.value)} /></span></label>
        <label>Category<select value={category} onChange={event => setCategory(event.target.value)}><option value="all">All Categories</option>{getCareerCategories().map(item => <option key={item} value={item}>{item}</option>)}</select></label>
      </div>
      <div className="career-picker-summary"><span role="status">{careers.length} {careers.length === 1 ? 'career' : 'careers'} available</span>{(search || category !== 'all') && <button type="button" onClick={clearFilters}>Clear Filters</button>}</div>
      <div className="career-picker-results">
        {careers.length === 0 ? <div className="career-picker-empty"><h3>No careers found</h3><p>Try another keyword or category.</p></div> : careers.map(career => (
          <button key={career.id} type="button" className="career-picker-result" aria-pressed={selectedId === career.id} onClick={() => onSelect(career.id)}>
            <BriefcaseBusiness size={24} aria-hidden="true" /><span className="career-picker-content"><strong>{career.name}</strong><span className="career-picker-category">{career.category}</span><span>{career.description}</span></span><span className="career-picker-action">{selectedId === career.id ? 'Selected' : 'Select'}</span>
          </button>
        ))}
      </div>
      <footer className="career-picker-footer"><small>Demonstration career catalog</small><button type="button" onClick={onClose}>Cancel</button></footer>
    </dialog>
  )
}
