import { useState } from 'react'
import {
  EXPLORE_CATEGORY_DISCOVERY, EXPLORE_FILTERS, normalizeExploreFilters, updateExploreFilter
} from '../../services/opportunityExploreCriteria'
import { OPPORTUNITY_PLATFORMS } from '../../services/opportunityPlatforms'
import {
  cleanSearchCriteria, cleanSearchName, cleanSearchPreferences, emptySearchPreferences, SEARCH_NAME_LIMIT
} from '../../services/opportunitySearchStorage'
import { searchIssue } from '../../services/opportunitySearchErrors'
import { SEARCH_LANGUAGES } from '../../services/opportunitySearchLocale'
import { SearchLanguageSelect } from './OpportunitySearchLanguage'
import { ExploreFilterInputs } from './OpportunityExploreFilters'
import '../../styles/opportunity-search-library.css'

const categoryOptions = Object.entries(EXPLORE_CATEGORY_DISCOVERY).map(([id, category]) => [id, category.name])
const platformOptions = OPPORTUNITY_PLATFORMS.map(platform => [platform.id, platform.name])
const textPreferences = [['countries', 'Preferred countries'], ['cities', 'Preferred cities'], ['languages', 'Preferred languages']]
const optionPreferences = [
  ['categories', 'Preferred categories', categoryOptions],
  ['workTypes', 'Preferred work types', EXPLORE_FILTERS.workType.options.map(value => [value, value])],
  ['fundingTypes', 'Preferred funding types', EXPLORE_FILTERS.funding.options.map(value => [value, value])],
  ['platforms', 'Preferred platforms', platformOptions]
]

function Choices({ label, options, selected, onChange }) {
  return (
    <details className="opportunity-search-choices">
      <summary>{label} · {selected.length} selected</summary>
      <div className="opportunity-search-choice-list">
        {options.map(([value, name]) => (
          <label key={value}>
            <input
              type="checkbox"
              checked={selected.includes(value)}
              onChange={event => onChange(event.target.checked ? [...selected, value] : selected.filter(item => item !== value))}
            />
            {name}
          </label>
        ))}
      </div>
    </details>
  )
}

function searchSummary(criteria, categories) {
  const category = categories.find(([id]) => id === criteria.categoryId)?.[1]
  const { country, city, location, worldwide, ...filters } = criteria.filters
  return [
    criteria.query, category, worldwide ? 'Worldwide' : [city, country, location].filter(Boolean).join(', '),
    ...Object.values(filters),
    criteria.searchLanguage ? `Search language: ${SEARCH_LANGUAGES[criteria.searchLanguage]}` : '',
    criteria.platforms.length ? `${criteria.platforms.length} selected platforms` : ''
  ].filter(Boolean).join(' · ') || 'All Opportunities'
}

function SavedEditor({ entry, categories, onClose, onSave }) {
  const [name, setName] = useState(entry.name)
  const [draft, setDraft] = useState(entry.criteria)
  const [error, setError] = useState('')

  function changeFilter(key, value) {
    setDraft({ ...draft, filters: updateExploreFilter(draft.filters, key, value) })
  }

  function submit(event) {
    event.preventDefault()
    const nextName = cleanSearchName(name)
    const criteria = cleanSearchCriteria(draft)
    if (!nextName || !criteria) {
      setError('Enter a name and valid keywords of up to 200 characters.')
      return
    }
    onSave({ ...entry, name: nextName, criteria })
  }

  return (
    <form className="opportunity-explore-filters opportunity-search-editor" onSubmit={submit}>
      <label>Name <input value={name} onChange={event => setName(event.target.value)} maxLength={SEARCH_NAME_LIMIT} required /></label>
      <label>Keywords <input value={draft.query} onChange={event => setDraft({ ...draft, query: event.target.value })} /></label>
      <SearchLanguageSelect value={draft.searchLanguage} onChange={searchLanguage => setDraft({ ...draft, searchLanguage })} />
      <label>Localized terms <input value={draft.localizedTerms ?? ''} maxLength={200}
        onChange={event => setDraft({ ...draft, localizedTerms: event.target.value })} /></label>
      <ExploreFilterInputs
        categories={categories}
        categoryId={draft.categoryId}
        filters={draft.filters}
        onCategoryChange={categoryId => setDraft({ ...draft, categoryId, localizedTerms: '', filters: normalizeExploreFilters(categoryId, draft.filters) })}
        onFilterChange={changeFilter}
      />
      <Choices label="Platforms" options={platformOptions} selected={draft.platforms} onChange={platforms => setDraft({ ...draft, platforms })} />
      <div className="opportunity-search-actions">
        <button type="submit">Save changes</button>
        <button type="button" onClick={onClose}>Cancel edit</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  )
}

function SavedSearches({ entries, current, categories, onChange, onRestore }) {
  const [name, setName] = useState('')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('newest')
  const [editing, setEditing] = useState('')
  const [error, setError] = useState('')
  const visible = entries.filter(entry => entry.name.toLowerCase().includes(search.trim().toLowerCase()))
  if (sort === 'name') visible.sort((first, second) => first.name.localeCompare(second.name))
  if (sort === 'oldest') visible.reverse()

  function saveCurrent(event) {
    event.preventDefault()
    const cleaned = cleanSearchName(name)
    if (!cleaned) {
      setError('Enter a name for this search.')
      return
    }
    onChange([{ id: crypto.randomUUID(), timestamp: Date.now(), name: cleaned, criteria: current }, ...entries])
    setName('')
    setError('')
  }

  return (
    <details className="opportunity-search-panel">
      <summary>Saved Searches <span>{entries.length}</span></summary>
      <form className="opportunity-search-inline" onSubmit={saveCurrent}>
        <label>Search name <input id="opportunity-saved-search-name" value={name} onChange={event => setName(event.target.value)} maxLength={SEARCH_NAME_LIMIT} /></label>
        <button type="submit" disabled={!current}>Save current search</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {entries.length > 0 && (
        <div className="opportunity-search-inline">
          <label>Find saved searches <input type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
          <label>Sort saved searches
            <select value={sort} onChange={event => setSort(event.target.value)}>
              <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name A–Z</option>
            </select>
          </label>
          <button type="button" onClick={() => {
            if (window.confirm('Delete all saved searches on this browser?')) onChange([])
          }}>Clear saved searches</button>
        </div>
      )}
      {visible.length ? (
        <ul className="opportunity-search-list">
          {visible.map(entry => (
            <li key={entry.id}>
              {editing === entry.id ? (
                <SavedEditor
                  entry={entry}
                  categories={categories}
                  onClose={() => setEditing('')}
                  onSave={updated => {
                    onChange(entries.map(item => item.id === updated.id ? updated : item))
                    setEditing('')
                  }}
                />
              ) : (
                <>
                  <strong>{entry.name}</strong>
                  <p>{searchSummary(entry.criteria, categories)}</p>
                  <div className="opportunity-search-actions">
                    <button type="button" onClick={() => onRestore(entry.criteria)}>Reuse</button>
                    <button type="button" onClick={() => setEditing(entry.id)}>Edit or rename</button>
                    <button type="button" onClick={() => onChange(entries.filter(item => item.id !== entry.id))}>Delete</button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : <p>{entries.length ? 'No saved searches match.' : 'No saved searches yet.'}</p>}
    </details>
  )
}

function PreferenceEditor({ preferences, onSave }) {
  const [draft, setDraft] = useState({
    ...preferences,
    ...Object.fromEntries(textPreferences.map(([key]) => [key, preferences[key].join('\n')]))
  })
  const [notice, setNotice] = useState('')
  const hasPreferences = Object.entries(preferences).some(([key, value]) => key === 'searchLanguage' ? value !== 'original' : value.length)

  function update(key, value) {
    setDraft({ ...draft, [key]: value })
    setNotice('')
  }

  function submit(event) {
    event.preventDefault()
    const values = {
      ...draft,
      ...Object.fromEntries(textPreferences.map(([key]) => [key, draft[key].split('\n')]))
    }
    onSave(cleanSearchPreferences(values))
    setNotice('Preferences saved.')
  }

  function clear() {
    const empty = emptySearchPreferences()
    onSave(empty)
    setDraft({ ...empty, countries: '', cities: '', languages: '' })
    setNotice('Preferences cleared.')
  }

  return (
    <details className="opportunity-search-panel">
      <summary>Search Preferences</summary>
      <p>Defaults apply on a fresh Explore visit. The first entry supplies each search filter where applicable. Add one country, city, or language per line.</p>
      <form onSubmit={submit} className="opportunity-search-preference-form">
        <div className="opportunity-search-inline">
          <SearchLanguageSelect label="Preferred search language" value={draft.searchLanguage}
            onChange={value => update('searchLanguage', value)} />
          {textPreferences.map(([key, label]) => (
            <label key={key}>{label}<textarea rows={2} value={draft[key]} onChange={event => update(key, event.target.value)} /></label>
          ))}
        </div>
        {optionPreferences.map(([key, label, options]) => (
          <Choices key={key} label={label} options={options} selected={draft[key]} onChange={value => update(key, value)} />
        ))}
        <div className="opportunity-search-actions">
          <button type="submit">Save preferences</button>
          <button type="button" disabled={!hasPreferences} onClick={clear}>Clear preferences</button>
        </div>
        {notice && <p role="status">{notice}</p>}
      </form>
    </details>
  )
}

function OpportunitySearchLibrary({ data, update, current, available, storageIssue, categories, onRestore }) {
  return (
    <section className="opportunity-search-library" aria-label="Search history and preferences">
      <p className="opportunity-search-local-note">Search history, saved searches, and preferences stay in this browser.</p>
      {storageIssue && <p role="status">{storageIssue.message}</p>}
      {!available && storageIssue?.code !== 'storage-unavailable' && storageIssue?.code !== 'storage-version' &&
        <p role="status">{searchIssue('storage-unavailable').message}</p>}
      <details className="opportunity-search-panel">
        <summary>Recent Searches <span>{data.history.length}</span></summary>
        <div className="opportunity-search-actions">
          <label>
            <input type="checkbox" checked={data.recording} onChange={event => update({ ...data, recording: event.target.checked })} />
            Record search history
          </label>
          <button type="button" disabled={!data.history.length && !data.navigation?.length} onClick={() => {
            if (window.confirm('Clear recent searches and stored navigation progress on this browser?')) update({ ...data, history: [], navigation: [] })
          }}>Clear history</button>
        </div>
        {data.history.length ? (
          <ul className="opportunity-search-list">
            {data.history.map(entry => (
              <li key={entry.id}>
                <strong>{searchSummary(entry.criteria, categories)}</strong>
                <p><time dateTime={new Date(entry.timestamp).toISOString()}>{new Date(entry.timestamp).toLocaleString()}</time></p>
                <div className="opportunity-search-actions">
                  <button type="button" onClick={() => onRestore(entry.criteria)}>Restore</button>
                  <button type="button" onClick={() => update({ ...data, history: data.history.filter(item => item.id !== entry.id) })}>Remove</button>
                </div>
              </li>
            ))}
          </ul>
        ) : <p>No recent searches yet.</p>}
      </details>
      <SavedSearches entries={data.saved} current={current} categories={categories} onChange={saved => update({ ...data, saved })} onRestore={onRestore} />
      <PreferenceEditor preferences={data.preferences} onSave={preferences => update({ ...data, preferences })} />
    </section>
  )
}

export default OpportunitySearchLibrary
