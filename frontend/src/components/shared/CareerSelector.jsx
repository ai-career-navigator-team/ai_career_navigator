import { useEffect, useId, useRef, useState } from 'react'
import { Search, ChevronDown, Check, Plus } from 'lucide-react'
import { careerCatalog, careerSuggestions } from '../../data/careerCatalog'
import './career-selector.css'

export default function CareerSelector({
  id,
  name,
  value = '',
  onChange,
  placeholder = 'Search or enter a career',
  required = false
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef(null)
  const searchRef = useRef(null)
  const panelId = useId()

  const search = query.trim().toLowerCase()

  const groups = careerCatalog.map(group => ({
    ...group,
    careers: group.careers.filter(career =>
      career.toLowerCase().includes(search) ||
      group.category.toLowerCase().includes(search)
    )
  })).filter(group => group.careers.length > 0)

  const resultCount = new Set(
    groups.flatMap(group => group.careers)
  ).size

  const exactMatch = careerSuggestions.some(
    career => career.toLowerCase() === search
  )

  useEffect(() => {
    function handleOutside(event) {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }

    document.addEventListener('pointerdown', handleOutside)

    return () => {
      document.removeEventListener('pointerdown', handleOutside)
    }
  }, [])

  useEffect(() => {
    if (open) searchRef.current?.focus()
  }, [open])

  function selectCareer(career) {
    onChange({
      target: { name, value: career }
    })
    setOpen(false)
    setQuery('')
    document.getElementById(id)?.focus()
  }

  return (
    <div
      className="career-selector"
      ref={rootRef}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false)
        }
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && open) {
          event.preventDefault()
          setOpen(false)
          document.getElementById(id)?.focus()
        }
      }}
    >
      <div className="career-selector-control">
        <input
          id={id}
          name={name}
          value={value}
          placeholder={placeholder}
          required={required}
          autoComplete="off"
          onChange={event => {
            onChange(event)
            setQuery(event.target.value)
          }}
        />

        <button
          type="button"
          className="career-selector-toggle"
          aria-label="Browse careers"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={() => {
            setQuery('')
            setOpen(current => !current)
          }}
        >
          <ChevronDown size={19} />
        </button>
      </div>

      {open && (
        <div className="career-selector-panel" id={panelId}>
          <div className="career-selector-search">
            <Search size={18} aria-hidden="true" />
            <input
              ref={searchRef}
              value={query}
              aria-label="Search professions"
              placeholder="Search professions or categories..."
              onChange={event => setQuery(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  if (query.trim()) selectCareer(query.trim())
                }
              }}
            />
          </div>

          <div className="career-selector-count" aria-live="polite">
            {resultCount} {resultCount === 1
              ? 'profession'
              : 'professions'} available
          </div>

          <div className="career-selector-results">
            {groups.map(group => (
              <section key={group.category}>
                <h3>{group.category}</h3>

                {group.careers.map(career => (
                  <button
                    key={career}
                    type="button"
                    className={
                      career === value
                        ? 'career-selector-option is-selected'
                        : 'career-selector-option'
                    }
                    aria-pressed={career === value}
                    onClick={() => selectCareer(career)}
                  >
                    <span>{career}</span>
                    {career === value && <Check size={16} />}
                  </button>
                ))}
              </section>
            ))}

            {groups.length === 0 && (
              <p className="career-selector-empty">
                No matching professions found.
              </p>
            )}

            {query.trim() && !exactMatch && (
              <button
                type="button"
                className="career-selector-custom"
                onClick={() => selectCareer(query.trim())}
              >
                <Plus size={17} />
                Add "{query.trim()}"
              </button>
            )}
          </div>

          <div className="career-selector-footer">
            Can't find your career? Enter your own.
          </div>
        </div>
      )}
    </div>
  )
}
