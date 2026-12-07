import { useRef, useState } from 'react'
import {
  ArrowLeftRight,
  Bookmark,
  History,
  PlusCircle,
} from 'lucide-react'

const TABS = [
  {
    id: 'new',
    label: 'New Comparison',
    icon: ArrowLeftRight,
  },
  {
    id: 'history',
    label: 'Comparison History',
    icon: History,
  },
  {
    id: 'saved',
    label: 'Saved Comparisons',
    icon: Bookmark,
  },
]

function CareerSelectionLayout() {
  return (
    <section
      className="compare-workspace__selection"
      aria-labelledby="compare-selection-title"
    >
      <h2 id="compare-selection-title">
        Select careers to compare
      </h2>

      <p className="compare-workspace__description">
        Choose 2 or 3 careers to start your comparison.
      </p>

      <div className="compare-workspace__slots">
        {[1, 2, 3].map(number => (
          <div
            key={number}
            className="compare-workspace__slot"
          >
            <PlusCircle size={32} aria-hidden="true" />

            <h3>Career {number}</h3>

            <span>
              {number === 3 ? 'Optional' : 'Required'}
            </span>

            <button
              type="button"
              disabled
              aria-label={`Select career ${number}`}
            >
              Select Career
            </button>
          </div>
        ))}
      </div>

      <div className="compare-workspace__actions">
        <span>0 of 3 careers selected</span>

        <button
          type="button"
          className="compare-workspace__primary"
          disabled
        >
          <ArrowLeftRight size={19} aria-hidden="true" />
          Compare Careers
        </button>
      </div>

      <p className="compare-workspace__availability">
        Career selection is not available yet.
      </p>
    </section>
  )
}

function EmptyComparisonPanel({ saved, onNew }) {
  const Icon = saved ? Bookmark : History

  return (
    <section className="compare-workspace__empty">
      <div
        className="compare-workspace__empty-icon"
        aria-hidden="true"
      >
        <Icon size={34} />
      </div>

      <h2>
        {saved
          ? 'No saved comparisons'
          : 'No comparisons yet'}
      </h2>

      <p>
        {saved
          ? 'Save your comparisons to revisit them later.'
          : 'Your previous career comparisons will appear here.'}
      </p>

      <p className="compare-workspace__availability">
        {saved
          ? 'Saving comparisons is not available yet.'
          : 'Comparison history is not available yet.'}
      </p>

      <button
        type="button"
        className="compare-workspace__primary"
        onClick={onNew}
      >
        <PlusCircle size={19} aria-hidden="true" />
        New Comparison
      </button>
    </section>
  )
}

export default function CompareCareersWorkspace() {
  const [activeTab, setActiveTab] = useState('new')
  const tabRefs = useRef({})

  function activateTab(id, focus = false) {
    setActiveTab(id)

    if (focus) {
      tabRefs.current[id]?.focus()
    }
  }

  function handleTabKeyDown(event, index) {
    let nextIndex

    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (index + 1) % TABS.length
        break

      case 'ArrowLeft':
        nextIndex = (index - 1 + TABS.length) % TABS.length
        break

      case 'Home':
        nextIndex = 0
        break

      case 'End':
        nextIndex = TABS.length - 1
        break

      default:
        return
    }

    event.preventDefault()
    activateTab(TABS[nextIndex].id, true)
  }

  return (
    <div className="compare-workspace">
      <div
        className="compare-workspace__tabs"
        role="tablist"
        aria-label="Career comparison views"
      >
        {TABS.map((tab, index) => {
          const Icon = tab.icon
          const selected = activeTab === tab.id

          return (
            <button
              key={tab.id}
              ref={element => {
                tabRefs.current[tab.id] = element
              }}
              type="button"
              role="tab"
              id={`compare-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`compare-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => activateTab(tab.id)}
              onKeyDown={event =>
                handleTabKeyDown(event, index)
              }
              className="compare-workspace__tab"
            >
              <Icon size={19} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {TABS.map(tab => (
        <div
          key={tab.id}
          id={`compare-panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`compare-tab-${tab.id}`}
          hidden={activeTab !== tab.id}
          tabIndex={0}
          className="compare-workspace__panel"
        >
          {tab.id === 'new' ? (
            <CareerSelectionLayout />
          ) : (
            <EmptyComparisonPanel
              saved={tab.id === 'saved'}
              onNew={() => activateTab('new', true)}
            />
          )}
        </div>
      ))}
    </div>
  )
}
