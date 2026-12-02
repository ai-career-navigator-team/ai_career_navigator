import { useState } from 'react'
import { ArrowUpRight, Copy } from 'lucide-react'
import { searchCriterionLabel } from '../../services/opportunityExternalSearch'

const methods = {
  'keyword-search': 'Plain-text web search',
  'structured-search': 'Platform search with native fields',
  website: 'Official website',
  unavailable: 'Unavailable'
}

function OpportunitySearchPreview({ platformName, execution, onOpen, opened }) {
  const [message, setMessage] = useState('')
  const { compatible, destination, method, query, unsupported, fallback, explanations, fallbackReason } = execution
  const textCriteria = Object.keys(compatible.text).map(searchCriterionLabel)
  const nativeCriteria = Object.entries(compatible.parameters).map(([key, value]) => `${searchCriterionLabel(key)}: ${value}`)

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
        <div><dt>Target country</dt><dd>{execution.targetCountry}{execution.targetCity && ` · ${execution.targetCity}`}</dd></div>
        <div><dt>Search language</dt><dd>{execution.searchLanguage}</dd></div>
        <div><dt>Original keywords</dt><dd>{execution.originalKeywords || 'None'}</dd></div>
        <div><dt>Category or edited terms</dt><dd>{execution.categoryTerms
          ? `${execution.categoryTerms} · ${execution.termSource}` : 'None sent'}</dd></div>
        <div><dt>Regional destination</dt><dd>{new URL(destination).hostname}</dd></div>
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
      <p>{explanations[0]}</p>
      {fallbackReason && <p>{fallbackReason}</p>}
      {unsupported.length > 0 && <p>Apply any additional filters on the provider’s website.</p>}
      <div className="opportunity-platform-card-actions">
        {onOpen ? (
          <button type="button" onClick={() => onOpen(false)}>
            {opened ? 'Reopen Search' : method === 'website' ? 'Open official site' : 'Open Search'}
            <ArrowUpRight size={15} aria-hidden="true" />
            <span className="opportunity-hub-visually-hidden"> (opens in a new tab)</span>
          </button>
        ) : <a href={destination} target="_blank" rel="noopener noreferrer">
          {method === 'website' ? 'Open official site' : 'Open Search'}
          <ArrowUpRight size={15} aria-hidden="true" />
          <span className="opportunity-hub-visually-hidden"> (opens in a new tab)</span>
        </a>}
        <button type="button" onClick={copyUrl}>
          <Copy size={14} aria-hidden="true" />
          {method === 'website' ? 'Copy site URL' : 'Copy Search URL'}
        </button>
      </div>
      {fallback && fallback.destination !== destination && (
        onOpen ? (
          <button className="opportunity-search-fallback" type="button" onClick={() => onOpen(true)}>
            Official website fallback <ArrowUpRight size={14} aria-hidden="true" />
            <span className="opportunity-hub-visually-hidden"> (opens in a new tab)</span>
          </button>
        ) : <a className="opportunity-search-fallback" href={fallback.destination} target="_blank" rel="noopener noreferrer">
          Official website fallback <ArrowUpRight size={14} aria-hidden="true" />
          <span className="opportunity-hub-visually-hidden"> (opens in a new tab)</span>
        </a>
      )}
      <p role="status">{message}</p>
    </details>
  )
}

export default OpportunitySearchPreview
