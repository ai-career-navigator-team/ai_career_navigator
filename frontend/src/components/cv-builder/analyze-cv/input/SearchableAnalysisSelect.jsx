import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'

export default function SearchableAnalysisSelect({
  label, placeholder, searchPlaceholder, emptyMessage, selectedLabel, error, getOptions, isSelected, onSelect, onCustom
}) {
  const id = useId()
  const container = useRef(null)
  const trigger = useRef(null)
  const search = useRef(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [above, setAbove] = useState(false)
  const options = open ? getOptions(query) : []
  const trimmed = query.trim()

  useEffect(() => {
    if (!open) return
    const root = container.current
    function closeOutside(event) {
      if (!root.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])

  function show() {
    const rect = trigger.current.getBoundingClientRect()
    setAbove(window.innerHeight - rect.bottom < 300 && rect.top > window.innerHeight - rect.bottom)
    setQuery('')
    setOpen(true)
  }

  function closeAndFocus() {
    setOpen(false)
    trigger.current?.focus()
  }

  useEffect(() => {
    if (open) search.current?.focus()
  }, [open])

  function choose(action) {
    action()
    closeAndFocus()
  }

  function handleKey(event) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      event.stopPropagation()
      closeAndFocus()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        show()
        return
      }
      const items = [search.current, ...container.current.querySelectorAll('[data-search-option]')]
      const index = items.indexOf(document.activeElement)
      const next = event.key === 'ArrowDown' ? index + 1 : index - 1
      items[(next + items.length) % items.length]?.focus()
    } else if (event.key === 'Enter' && event.target === search.current && trimmed && !options.length) {
      event.preventDefault()
      choose(() => onCustom(query))
    }
  }

  return (
    <div ref={container} className="analyze-cv-field analyze-cv-search-select"
      onKeyDown={handleKey} onBlur={event => { if (open && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
      <span id={id + '-label'}>{label} <small>Optional</small></span>
      <button ref={trigger} type="button" className="analyze-cv-search-trigger"
        aria-expanded={open} aria-controls={id + '-popup'} aria-invalid={Boolean(error)}
        aria-describedby={error ? id + '-error' : undefined} aria-labelledby={id + '-label ' + id + '-value'}
        onClick={() => open ? setOpen(false) : show()}>
        <span id={id + '-value'} dir="auto">{selectedLabel || placeholder}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <span id={id + '-error'} className="analyze-cv-field-error" aria-live="polite">{error}</span>
      {open && (
        <div id={id + '-popup'} className="analyze-cv-search-popup" data-above={above || undefined}
          role="group" aria-labelledby={id + '-label'}>
          <input ref={search} type="search" aria-label={searchPlaceholder} placeholder={searchPlaceholder}
            value={query} onChange={event => setQuery(event.target.value)} />
          <div className="analyze-cv-search-options">
            {!trimmed && selectedLabel && <button type="button" data-search-option onClick={() => choose(() => onSelect(null))}>Clear selection</button>}
            {options.map(option => (
              <button key={option.id} type="button" data-search-option aria-pressed={isSelected(option)}
                onClick={() => choose(() => onSelect(option))}>
                <span dir="auto">{option.label}{option.industryLabel && <small>{option.industryLabel}</small>}</span>
                {isSelected(option) && <Check size={15} aria-hidden="true" />}
              </button>
            ))}
            {!options.length && (
              <>
                <p role="status">{emptyMessage}</p>
                {trimmed && <button type="button" data-search-option onClick={() => choose(() => onCustom(query))}>
                  <span dir="auto">Add &quot;{trimmed}&quot;</span>
                </button>}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
