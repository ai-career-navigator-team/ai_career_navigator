import { useLocale } from '../../../../lib/locale'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'

export default function SearchableAnalysisSelect({
  label, placeholder, searchPlaceholder, emptyMessage, description, selectedOption, selectedLabel, error,
  getOptions, getGroups, isSelected, onSelect, onCustom
}) {
  const { t } = useLocale()
  const id = useId()
  const container = useRef(null)
  const trigger = useRef(null)
  const search = useRef(null)
  const popup = useRef(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeId, setActiveId] = useState(null)
  const groups = open && getGroups ? getGroups(query) : []
  const options = open ? (getGroups ? groups.flatMap(group => group.options) : getOptions(query)) : []
  const currentLabel = selectedOption?.label ?? selectedLabel
  const listId = id + '-list'
  const optionId = value => listId + '-' + value
  const describedBy = [description && id + '-description', error && id + '-error'].filter(Boolean).join(' ') || undefined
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
    setQuery('')
    setActiveId(selectedOption?.id ?? null)
    setOpen(true)
  }

  useLayoutEffect(() => {
    if (!open) return

    const viewport = window.visualViewport
    function fitPopup() {
      const rect = container.current.getBoundingClientRect()
      const top = viewport?.offsetTop ?? 0
      const bottom = top + (viewport?.height ?? window.innerHeight)
      const spaceAbove = rect.top - top - 12
      const spaceBelow = bottom - rect.bottom - 12
      const above = spaceBelow < 330 && spaceAbove > spaceBelow
      popup.current.toggleAttribute('data-above', above)
      popup.current.style.maxHeight = `${Math.max(0, above ? spaceAbove : spaceBelow)}px`
    }
    fitPopup()
    window.addEventListener('resize', fitPopup)
    window.addEventListener('scroll', fitPopup)
    viewport?.addEventListener('resize', fitPopup)
    viewport?.addEventListener('scroll', fitPopup)
    return () => {
      window.removeEventListener('resize', fitPopup)
      window.removeEventListener('scroll', fitPopup)
      viewport?.removeEventListener('resize', fitPopup)
      viewport?.removeEventListener('scroll', fitPopup)
    }
  }, [open])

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
      if (getGroups) {
        if (!options.length) return
        const index = options.findIndex(option => option.id === activeId)
        const next = index < 0
          ? (event.key === 'ArrowDown' ? 0 : options.length - 1)
          : (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
        const option = options[next]
        setActiveId(option.id)
        search.current?.focus({ preventScroll: true })
        document.getElementById(optionId(option.id))?.scrollIntoView({ block: 'nearest' })
        return
      }
      const items = [search.current, ...container.current.querySelectorAll('[data-search-option]')]
      const index = items.indexOf(document.activeElement)
      const next = event.key === 'ArrowDown' ? index + 1 : index - 1
      items[(next + items.length) % items.length]?.focus()
    } else if (event.key === 'Enter' && event.target === search.current) {
      const active = getGroups && options.find(option => option.id === activeId)
      if (active) {
        event.preventDefault()
        choose(() => onSelect(active))
      } else if (onCustom && trimmed && !options.length) {
        event.preventDefault()
        choose(() => onCustom(query))
      }
    }
  }

  return (
    <div ref={container} className="analyze-cv-field analyze-cv-search-select"
      onKeyDown={handleKey} onBlur={event => { if (open && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
      <span id={id + '-label'}>{label} <small>{t('Optional', '可选')}</small></span>
      <button ref={trigger} type="button" className="analyze-cv-search-trigger"
        aria-expanded={open} aria-controls={id + '-popup'} aria-invalid={Boolean(error)}
        aria-describedby={describedBy} aria-labelledby={id + '-label ' + id + '-value'}
        onClick={() => open ? setOpen(false) : show()}>
        <span id={id + '-value'} dir="auto">
          {selectedOption?.flag && <span className="analyze-cv-market-flag" aria-hidden="true">{selectedOption.flag}</span>}
          {currentLabel || placeholder}
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {description && <small id={id + '-description'} className="analyze-cv-search-description">{description}</small>}
      <span id={id + '-error'} className="analyze-cv-field-error" aria-live="polite">{error}</span>
      {open && (
        <div ref={popup} id={id + '-popup'} className="analyze-cv-search-popup"
          role="group" aria-labelledby={id + '-label'}>
          <input ref={search} type="search" aria-label={searchPlaceholder} placeholder={searchPlaceholder}
            role={getGroups ? 'combobox' : undefined} aria-expanded={getGroups ? true : undefined}
            aria-controls={getGroups ? listId : undefined} aria-autocomplete={getGroups ? 'list' : undefined}
            aria-activedescendant={getGroups && options.some(option => option.id === activeId) ? optionId(activeId) : undefined}
            value={query} onChange={event => {
              setQuery(event.target.value)
              setActiveId(null)
            }} />
          {getGroups && currentLabel && (
            <button type="button" className="analyze-cv-market-clear" onClick={() => choose(() => onSelect(null))}>
              {t('Clear selection', '清除选择')}
            </button>
          )}
          {getGroups ? (
            <>
              <div id={listId} className="analyze-cv-search-options" role="listbox" aria-labelledby={id + '-label'}>
                {groups.map(group => (
                  <div key={group.id} role="group" aria-labelledby={listId + '-' + group.id}>
                    <div id={listId + '-' + group.id} className="analyze-cv-market-group">{group.label}</div>
                    {group.options.map(option => (
                      <div key={option.id} id={optionId(option.id)} role="option" aria-selected={isSelected(option)}
                        data-active={activeId === option.id || undefined} className="analyze-cv-market-option"
                        onMouseDown={event => event.preventDefault()} onClick={() => choose(() => onSelect(option))}>
                        <span className="analyze-cv-market-flag" aria-hidden="true">{option.flag}</span>
                        <span>{option.label}</span>
                        {isSelected(option) && <Check size={15} aria-hidden="true" />}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              {!options.length && <p role="status">{emptyMessage}</p>}
            </>
          ) : (
            <div className="analyze-cv-search-options">
              {!trimmed && selectedLabel && <button type="button" data-search-option onClick={() => choose(() => onSelect(null))}>{t('Clear selection', '清除选择')}</button>}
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
                    <span dir="auto">{t(`Add “${trimmed}”`, `添加“${trimmed}”`)}</span>
                  </button>}
                </>
            )}
          </div>
          )}
        </div>
      )}
    </div>
  )
}
