import { useState } from 'react'
import {
  ArrowUpRight, Award, BriefcaseBusiness, CalendarDays, Code,
  FlaskConical, GraduationCap, HeartHandshake, Search
} from 'lucide-react'
import { EXPLORE_CATEGORY_DISCOVERY } from '../../services/opportunityExploreCriteria'
import {
  findOpportunityPlatforms, getPlatformLink, parsePlatformSelections, PLATFORM_REGIONS,
  resolvePlatformRegion
} from '../../services/opportunityPlatforms'

import '../../styles/opportunity-platforms.css'

const storageKey = 'opportunity-hub.platform-selections'
const batchSize = 6
const categoryOptions = Object.entries(EXPLORE_CATEGORY_DISCOVERY)
const icons = {
  award: Award,
  briefcase: BriefcaseBusiness,
  calendar: CalendarDays,
  code: Code,
  education: GraduationCap,
  heart: HeartHandshake,
  research: FlaskConical,
  search: Search
}

function readSelections() {
  try {
    return parsePlatformSelections(window.localStorage.getItem(storageKey))
  } catch {
    return []
  }
}

function PlatformCard({ platform, selected, onToggle, categoryTerms, query }) {
  const Icon = icons[platform.icon]
  const isSearch = platform.navigation === 'keyword-search'
  const categories = platform.categories.length === categoryOptions.length
    ? 'All opportunity categories'
    : platform.categories.map(id => EXPLORE_CATEGORY_DISCOVERY[id].name).join(' · ')

  return (
    <li className="opportunity-platform-card" data-platform={platform.id}>
      <div className="opportunity-platform-card-heading">
        <span className="opportunity-hub-category-icon"><Icon size={19} aria-hidden="true" /></span>
        <h3>{platform.name}</h3>
      </div>
      <p>{platform.description}</p>
      <p className="opportunity-platform-categories">{categories}</p>
      <p className="opportunity-platform-market">
        {platform.regions.map(region => PLATFORM_REGIONS[region]).join(' · ')} / {platform.languages.join(', ')}
      </p>
      <div className="opportunity-platform-card-actions">
        <button type="button" aria-pressed={selected} aria-label={`Select ${platform.name}`} onClick={onToggle}>
          {selected ? 'Selected' : 'Select'}
        </button>
        <a
          href={getPlatformLink(platform, categoryTerms, query)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${isSearch ? 'Search on' : 'Open official site for'} ${platform.name} (opens in a new tab)`}
        >
          {isSearch ? 'Keyword search' : 'Official site'} <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      </div>
    </li>
  )
}

function OpportunityPlatformDirectory({ categoryId, categoryTerms, query, filters }) {
  const [view, setView] = useState('recommended')
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [region, setRegion] = useState('')
  const [limit, setLimit] = useState(batchSize)
  const [selected, setSelected] = useState(readSelections)
  const [storageUnavailable, setStorageUnavailable] = useState(false)
  const recommended = view === 'recommended'
  const location = filters.worldwide ? '' : resolvePlatformRegion(filters.country, filters.location)
  const platforms = findOpportunityPlatforms({
    category: category || (recommended ? categoryId : ''),
    location,
    region,
    name,
    recommended
  })

  function saveSelections(next) {
    setSelected(next)
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      setStorageUnavailable(true)
    }
  }

  function toggle(id) {
    saveSelections(selected.includes(id) ? selected.filter(item => item !== id) : [...selected, id])
  }

  function changeView(next) {
    setView(next)
    setCategory('')
    setRegion('')
    setLimit(batchSize)
  }

  return (
    <section className="opportunity-platform-directory" aria-labelledby="explore-platforms">
      <h2 id="explore-platforms">Search Platforms</h2>
      <div className="opportunity-platform-controls">
        <div className="opportunity-platform-toolbar">
          <div className="opportunity-platform-views" role="group" aria-label="Platform view">
            <button type="button" aria-pressed={recommended} onClick={() => changeView('recommended')}>Recommended Platforms</button>
            <button type="button" aria-pressed={!recommended} onClick={() => changeView('all')}>All Platforms</button>
          </div>
          <div className="opportunity-platform-selection">
            <span role="status">{selected.length} selected</span>
            <button type="button" disabled={!selected.length} onClick={() => saveSelections([])}>Clear selections</button>
          </div>
        </div>
        <div className="opportunity-platform-fields">
          <label>
            Platform name
            <input
              type="search"
              value={name}
              placeholder="Search platforms"
              onChange={event => { setName(event.target.value); setLimit(batchSize) }}
            />
          </label>
          <label>
            Platform category
            <select value={category} onChange={event => { setCategory(event.target.value); setLimit(batchSize) }}>
              <option value="">{recommended && categoryId ? 'Use Explore category' : 'All categories'}</option>
              {categoryOptions.map(([id, { name: label }]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label>
            Platform region
            <select value={region} onChange={event => { setRegion(event.target.value); setLimit(batchSize) }}>
              <option value="">All regions</option>
              {Object.entries(PLATFORM_REGIONS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        </div>
        <p>Official site links open the provider. Keyword search sends your search text and category as web search terms.</p>
        {storageUnavailable && <p role="status">Selections are available on this page. Browser storage is unavailable.</p>}
      </div>
      {platforms.length ? (
        <>
          <ul className="opportunity-platform-grid" aria-label="Search platforms">
            {platforms.slice(0, limit).map(platform => (
              <PlatformCard
                key={platform.id}
                platform={platform}
                selected={selected.includes(platform.id)}
                categoryTerms={categoryTerms}
                query={query}
                onToggle={() => toggle(platform.id)}
              />
            ))}
          </ul>
          {platforms.length > limit && (
            <button className="opportunity-platform-more" type="button" onClick={() => setLimit(limit + batchSize)}>
              Show more platforms ({Math.min(limit, platforms.length)} of {platforms.length})
            </button>
          )}
        </>
      ) : <p className="opportunity-platform-empty" role="status">No platforms match these filters.</p>}
    </section>
  )
}

export default OpportunityPlatformDirectory
