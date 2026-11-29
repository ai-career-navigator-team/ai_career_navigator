import { useLocale } from '../../../lib/locale'
import { Ellipsis } from 'lucide-react'
import { useId, useLayoutEffect, useRef, useState } from 'react'

export default function SkillActionMenu({ skill, onEdit, onRemove }) {
  const { t } = useLocale()
  const menuId = useId()
  const trigger = useRef(null)
  const items = useRef(null)
  const [initialIndex, setInitialIndex] = useState(null)
  const isOpen = initialIndex !== null

  useLayoutEffect(() => {
    if (initialIndex !== null) items.current.children[initialIndex].focus()
  }, [initialIndex])

  function close({ restoreFocus = false } = {}) {
    setInitialIndex(null)
    if (restoreFocus) trigger.current.focus()
  }

  function handleTriggerKey(event) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    setInitialIndex(event.key === 'ArrowUp' ? 1 : 0)
  }

  function handleMenuKey(event) {
    const options = Array.from(event.currentTarget.children)
    const current = options.indexOf(document.activeElement)

    switch (event.key) {
      case 'Escape':
        event.preventDefault()
        close({ restoreFocus: true })
        return
      case 'Tab':
        close({ restoreFocus: true })
        return
      case 'ArrowDown':
        event.preventDefault()
        options[(current + 1) % options.length].focus()
        return
      case 'ArrowUp':
        event.preventDefault()
        options[(current + options.length - 1) % options.length].focus()
        return
      case 'Home':
        event.preventDefault()
        options[0].focus()
        return
      case 'End':
        event.preventDefault()
        options.at(-1).focus()
        return
    }
  }

  function choose(action) {
    close()
    action(skill.id, trigger.current)
  }

  return (
    <div className="skill-profile__actions" onBlur={event => {
      if (isOpen && !event.currentTarget.contains(event.relatedTarget)) close()
    }}>
      <button
        ref={trigger}
        type="button"
        className="skill-profile__actions-trigger"
        aria-label={`Actions for ${skill.name}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => isOpen ? close({ restoreFocus: true }) : setInitialIndex(0)}
        onKeyDown={handleTriggerKey}
      >
        <Ellipsis size={20} aria-hidden="true" />
      </button>
      {isOpen && (
        <div ref={items} id={menuId} role="menu" aria-label={`Actions for ${skill.name}`} onKeyDown={handleMenuKey}>
          <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose(onEdit)}>{t('Edit Skill','编辑技能')}</button>
          <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose(onRemove)}>{t('Remove Skill','移除技能')}</button>
        </div>
      )}
    </div>
  )
}
