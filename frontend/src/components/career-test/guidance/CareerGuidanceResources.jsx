import { useState } from 'react'
import { categories, secureUrl, filterResources } from '../../../services/careerGuidance/careerGuidanceResources'
const labels = { course: 'Courses', certification: 'Certifications', material: 'Learning Materials', project: 'Practice Projects', workshop: 'Workshops', other: 'Other Resources' }
export default function CareerGuidanceResources({ entries, demonstration }) {
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const visible = filterResources(entries, category, query)
  return <div className="guidance-extra">
    <label>Search resources<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
    <label>Resource category<select value={category} onChange={e => setCategory(e.target.value)}><option value="all">All Resources</option>{categories.map(c => <option key={c} value={c}>{labels[c]}</option>)}</select></label>
    <p role="status">{visible.length} of {entries.length} resources</p>
    {!visible.length && <button type="button" onClick={() => { setQuery(''); setCategory('all') }}>Clear filters</button>}
    <ul className="career-guidance-entries">{visible.map(entry => <li key={entry.id}>
      <p>{labels[entry.category ?? 'other']}</p>
      <details><summary dir="auto">{entry.title}</summary>{entry.description && <p dir="auto">{entry.description}</p>}{entry.provider && <p dir="auto">Provider: {entry.provider}</p>}</details>
      {!demonstration && secureUrl(entry.url) ? <a href={entry.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Open resource (new tab)</a> : <p>{demonstration ? 'Preview resource' : 'Resource link unavailable'}</p>}
    </li>)}</ul>
    <p>Learning Hub integration is not available in this version.</p>
  </div>
}
