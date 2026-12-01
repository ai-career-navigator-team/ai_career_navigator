import { useRef } from 'react'
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import {
  EXPLORE_FILTERS, EXPLORE_TEXT_LIMIT, getExploreFilterKeys
} from '../../services/opportunityExploreCriteria'

function FilterField({ name, label, options, value = '', onChange, disabled = false }) {
  return (
    <label>
      {label}
      {options ? (
        <select name={name} value={value} onChange={onChange}>
          <option value="">Any</option>
          {options.map(option => <option key={option}>{option}</option>)}
        </select>
      ) : (
        <input name={name} value={value} onChange={onChange} disabled={disabled} maxLength={EXPLORE_TEXT_LIMIT} />
      )}
    </label>
  )
}

export function ExploreFilterInputs({ categories, categoryId, filters, onCategoryChange, onFilterChange }) {
  function change(event) {
    onFilterChange(event.target.name, event.target.value)
  }

  return (
    <>
      <div className="opportunity-explore-filter-grid">
        <label>
          Category
          <select value={categoryId} onChange={event => onCategoryChange(event.target.value)}>
            <option value="">All categories</option>
            {categories.map(([id, name]) => <option value={id} key={id}>{name}</option>)}
          </select>
        </label>
        <FilterField name="country" label="Country" value={filters.country} onChange={change} disabled={Boolean(filters.worldwide)} />
        <FilterField name="city" label="City" value={filters.city} onChange={change} disabled={Boolean(filters.worldwide)} />
        <label className="opportunity-explore-worldwide">
          <input
            type="checkbox"
            checked={Boolean(filters.worldwide)}
            onChange={event => onFilterChange('worldwide', event.target.checked ? 'true' : '')}
          />
          Worldwide location
        </label>
      </div>
      <details>
        <summary>Advanced filters <ChevronDown size={16} aria-hidden="true" /></summary>
        <div className="opportunity-explore-filter-grid">
          {getExploreFilterKeys(categoryId).map(name => (
            <FilterField key={name} name={name} {...EXPLORE_FILTERS[name]} value={filters[name]} onChange={change} />
          ))}
        </div>
      </details>
    </>
  )
}

function FilterFields({ onApply, ...fields }) {
  return (
    <form className="opportunity-explore-filters" onSubmit={onApply}>
      <ExploreFilterInputs {...fields} />
      <button className="opportunity-explore-apply" type="submit">Apply Filters</button>
    </form>
  )
}

function OpportunityExploreFilters({ chips, onRemove, onClear, onApply, ...fields }) {
  const dialogRef = useRef(null)

  return (
    <div className="opportunity-explore-filter-panel">
      <div className="opportunity-explore-filter-toolbar">
        <button
          className="opportunity-explore-open-filters"
          type="button"
          aria-haspopup="dialog"
          onClick={() => dialogRef.current.showModal()}
        >
          <SlidersHorizontal size={17} aria-hidden="true" /> Filters
        </button>
        <span role="status">{chips.length} active {chips.length === 1 ? 'filter' : 'filters'}</span>
        <button type="button" disabled={!chips.length} onClick={onClear}>Clear All Filters</button>
      </div>
      <div className="opportunity-explore-desktop-filters">
        <FilterFields {...fields} onApply={onApply} />
      </div>
      <dialog className="opportunity-explore-filter-drawer" ref={dialogRef} aria-labelledby="explore-filter-drawer-title">
        <div className="opportunity-explore-drawer-heading">
          <h2 id="explore-filter-drawer-title">Search filters</h2>
          <button type="button" aria-label="Close filters" onClick={() => dialogRef.current.close()}><X size={22} /></button>
        </div>
        <FilterFields
          {...fields}
          onApply={event => {
            if (onApply(event)) dialogRef.current.close()
          }}
        />
      </dialog>
      {chips.length > 0 && (
        <ul className="opportunity-explore-chips" aria-label="Active filters">
          {chips.map(([key, label]) => (
            <li key={key}>
              <button type="button" onClick={() => onRemove(key)} aria-label={`Remove ${label}`}>
                {label} <X size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default OpportunityExploreFilters
