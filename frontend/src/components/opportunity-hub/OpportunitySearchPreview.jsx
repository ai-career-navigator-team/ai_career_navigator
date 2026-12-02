import { useState } from 'react'
import { ArrowUpRight, Copy } from 'lucide-react'
import { searchCriterionLabel } from '../../services/opportunityExternalSearch'

const methods = {
  'keyword-search': 'Plain-text web search',
  'structured-search': 'Native platform filters',
  website: 'Official website'
}

function OpportunitySearchPreview({ platformName, execution }) {
  const [message, setMessage] = useState('')
  const { compatible, destination, method, query, unsupported } = execution
  const textCriteria = Object.keys(compatible.text).map(searchCriterionLabel)
  const nativeCriteria = Object.keys(compatible.parameters).map(searchCriterionLabel)

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(destination)
      setMessage('Search URL copied.')
    } catch {
      setMessage('Could not copy. Open the destination to copy its address from the browser.')
    }
  }

  return (
    <details className="opportunity-search-preview">
      <summary aria-label={`Search preview for ${platformName}`}>Search preview</summary>
      <dl>
        <div><dt>Platform</dt><dd>{platformName}</dd></div>
        <div><dt>Method</dt><dd>{methods[method]}</dd></div>
        {query && <div><dt>Search query</dt><dd className="opportunity-search-preview-query">{query}</dd></div>}
        <div><dt>Plain-text terms</dt><dd>{textCriteria.join(', ') || 'None'}</dd></div>
        <div><dt>Native platform filters</dt><dd>{nativeCriteria.join(', ') || 'None'}</dd></div>
        <div>
          <dt>Stays in Explore</dt>
          <dd>{unsupported.length ? unsupported.map(item => (
            <span key={item.key} className="opportunity-search-preview-unsupported">
              {item.label}{item.reason && ` · ${item.reason}`}
            </span>
          )) : 'None'}</dd>
        </div>
      </dl>
      <div className="opportunity-platform-card-actions">
        <a href={destination} target="_blank" rel="noopener noreferrer">
          {method === 'website' ? 'Open official site' : 'Open Search'}
          <ArrowUpRight size={15} aria-hidden="true" />
          <span className="opportunity-hub-visually-hidden"> (opens in a new tab)</span>
        </a>
        <button type="button" onClick={copyUrl}>
          <Copy size={14} aria-hidden="true" />
          {method === 'website' ? 'Copy site URL' : 'Copy Search URL'}
        </button>
      </div>
      <p role="status">{message}</p>
    </details>
  )
}

export default OpportunitySearchPreview
