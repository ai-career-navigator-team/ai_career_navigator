import { useState } from 'react'
import { localizedCategoryTerms, normalizeLocalizedTerms, SEARCH_LANGUAGES } from '../../services/opportunitySearchLocale'

export function SearchLanguageSelect({ label = 'Search language', value = 'original', onChange, id }) {
  return (
    <label>
      {label}
      <select id={id} value={value} onChange={event => onChange(event.target.value)}>
        {Object.entries(SEARCH_LANGUAGES).map(([code, name]) => <option value={code} key={code}>{name}</option>)}
      </select>
    </label>
  )
}

function OpportunitySearchLanguage({ categoryId, adaptation, onApply }) {
  const [language, setLanguage] = useState(adaptation.searchLanguage)
  const [terms, setTerms] = useState(adaptation.localizedTerms)
  const [error, setError] = useState('')
  const dictionaryTerms = localizedCategoryTerms(language, categoryId)

  function apply(event) {
    event.preventDefault()
    const localizedTerms = normalizeLocalizedTerms(terms)
    if (terms.trim() && !localizedTerms) {
      setError('Enter valid search terms of up to 200 characters.')
      return
    }
    setError('')
    onApply({ searchLanguage: language, localizedTerms })
  }

  return (
    <form className="opportunity-platform-language" aria-label="External search language" onSubmit={apply}>
      <SearchLanguageSelect id="explore-search-language" value={language} onChange={setLanguage} />
      <label>
        Localized terms
        <input
          value={terms}
          onChange={event => setTerms(event.target.value)}
          placeholder={dictionaryTerms || 'Use category defaults'}
          maxLength={200}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'opportunity-language-error' : 'opportunity-language-help'}
        />
      </label>
      <button type="submit">Apply search language</button>
      <p id="opportunity-language-help">
        Dictionary terms are added separately from your keywords. Enter your own terms to replace the dictionary terms.
      </p>
      {error && <p id="opportunity-language-error" role="alert">{error}</p>}
    </form>
  )
}

export default OpportunitySearchLanguage
