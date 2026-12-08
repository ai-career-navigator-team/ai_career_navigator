import { getAnalysisReadiness } from '../../services/opportunity-analyzer/readiness.js'
import { useRef, useState } from 'react'
import { ScanSearch } from 'lucide-react'
import { EXPLORE_CATEGORY_DISCOVERY } from '../../services/opportunityExploreCriteria'
import {
  ANALYZER_DESCRIPTION_LIMITS, ANALYZER_LANGUAGES, ANALYZER_METADATA_FIELDS, ANALYZER_MODES,
  ANALYZER_SECTIONS, ANALYZER_SOURCES, buildAnalyzerConfiguration, createAnalyzerDraft,
  measureAnalyzerDescription
} from '../../services/opportunityAnalyzerConfiguration'

const methods = { description: 'Paste Description', url: 'Opportunity URL' }
const categoryLabel = category => category
  ? EXPLORE_CATEGORY_DISCOVERY[category].name.replace(' and ', ' & ')
  : 'Auto-detect (planned)'
const toggle = (values, id) => values.includes(id) ? values.filter(value => value !== id) : [...values, id]

function OpportunityDescription({ value, manual, error, onChange }) {
  const field = useRef(null)
  const { characters, words } = measureAnalyzerDescription(value)
  const { min, max } = ANALYZER_DESCRIPTION_LIMITS

  return (
    <div className="opportunity-analyzer-field">
      <label htmlFor="analyzer-description">{manual ? 'Manually provided description' : 'Opportunity description'}</label>
      <textarea id="analyzer-description" ref={field} rows={manual ? 4 : 6} value={value}
        placeholder="Paste a job, internship, scholarship or program description here..."
        aria-invalid={Boolean(error) || undefined}
        aria-describedby="analyzer-character-count analyzer-description-help"
        onChange={event => onChange(event.target.value)} />
      <div className="opportunity-analyzer-description-actions">
        <span id="analyzer-character-count">
          {characters.toLocaleString()} {characters === 1 ? 'character' : 'characters'} · {words.toLocaleString()} {words === 1 ? 'word' : 'words'}
        </span>
        <button type="button" disabled={!value} onClick={() => {
          onChange('')
          field.current?.focus()
        }}>Clear description</button>
      </div>
      <p id="analyzer-description-help">
        {manual && 'Paste the source text to complete URL mode. '}
        Use {min.toLocaleString()}–{max.toLocaleString()} characters after whitespace normalization.
        {error && <strong className="opportunity-analyzer-error"> {error}</strong>}
      </p>
    </div>
  )
}

function OptionalMetadata({ values, onChange }) {
  return (
    <details className="opportunity-analyzer-details">
      <summary>Optional opportunity information</summary>
      <div className="opportunity-analyzer-fields">
        {Object.entries(ANALYZER_METADATA_FIELDS).map(([id, label]) => {
          const props = {
            id: `analyzer-metadata-${id}`,
            value: values[id],
            onChange: event => onChange(id, event.target.value)
          }
          return (
            <div className="opportunity-analyzer-field" key={id}>
              <label htmlFor={props.id}>{label}</label>
              {id === 'notes' ? <textarea {...props} rows={3} /> :
                <input {...props} type={id === 'deadline' ? 'date' : 'text'} />}
            </div>
          )
        })}
      </div>
    </details>
  )
}

function AnalysisOptions({ draft, errors, update }) {
  return (
    <details className="opportunity-analyzer-details">
      <summary>Analysis options <span>{ANALYZER_MODES[draft.mode]} · {ANALYZER_LANGUAGES[draft.language]}</span></summary>
      <div className="opportunity-analyzer-option-body">
        <fieldset className="opportunity-analyzer-methods" aria-describedby="analyzer-mode-help">
          <legend>Analysis depth</legend>
          {Object.entries(ANALYZER_MODES).map(([id, label]) => (
            <label key={id}>
              <input type="radio" name="analyzer-mode" value={id}
                checked={draft.mode === id} onChange={() => update('mode', id)} />
              {label}
            </label>
          ))}
        </fieldset>
        <p id="analyzer-mode-help">Quick includes Overview and Requirements. Complete includes all eight sections. Custom includes only the sections you select.</p>
        {draft.mode === 'custom' && (
          <fieldset className="opportunity-analyzer-checks" aria-describedby="analyzer-sections-error">
            <legend>Custom sections</legend>
            {Object.entries(ANALYZER_SECTIONS).map(([id, label]) => (
              <label key={id}>
                <input type="checkbox" checked={draft.customSections.includes(id)}
                  onChange={() => update('customSections', toggle(draft.customSections, id))} />
                {label}
              </label>
            ))}
            <p id="analyzer-sections-error" className="opportunity-analyzer-error">{errors.sections}</p>
          </fieldset>
        )}
        <fieldset className="opportunity-analyzer-checks" aria-describedby="analyzer-source-help">
          <legend>Personalization sources (optional)</legend>
          <p id="analyzer-source-help">
            Profile Compatibility and Skill Gap Analysis need relevant background or skills for a personalized comparison.
            AI Recommendations and the Application Action Plan can use available sources to tailor guidance.
            Selections request sources for future use. Availability is unverified and this page accesses no personal data.
          </p>
          {Object.entries(ANALYZER_SOURCES).map(([id, { label, purpose }]) => (
            <label key={id}>
              <input type="checkbox" checked={draft.sources.includes(id)}
                aria-describedby={`analyzer-source-${id}`}
                onChange={() => update('sources', toggle(draft.sources, id))} />
              <span>{label}<small id={`analyzer-source-${id}`}>{purpose}</small></span>
            </label>
          ))}
        </fieldset>
        <div className="opportunity-analyzer-field opportunity-analyzer-category">
          <label htmlFor="analyzer-language">Analysis output language</label>
          <select id="analyzer-language" value={draft.language} aria-describedby="analyzer-language-help"
            onChange={event => update('language', event.target.value)}>
            {Object.entries(ANALYZER_LANGUAGES).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
          </select>
          <p id="analyzer-language-help">This preference applies to future analysis output and is independent of the interface language.</p>
        </div>
      </div>
    </details>
  )
}

function ConfigurationSummary({ configuration, errors, isValid, onReset }) {
  const { sourceType, category, mode, requestedSections, requestedSources, outputLanguage } = configuration
  return (
    <section className="opportunity-analyzer-summary" aria-labelledby="analyzer-summary-title">
      <div className="opportunity-analyzer-summary-heading">
        <h3 id="analyzer-summary-title">Configuration Summary</h3>
        <button type="button" onClick={onReset}>Reset Configuration</button>
      </div>
      <dl>
        <div><dt>Input method</dt><dd>{methods[sourceType]}</dd></div>
        <div><dt>Category</dt><dd>{categoryLabel(category)}</dd></div>
        <div><dt>Analysis depth</dt><dd>{ANALYZER_MODES[mode]}</dd></div>
        <div><dt>Output language</dt><dd>{ANALYZER_LANGUAGES[outputLanguage]}</dd></div>
        <div><dt>Selected sections</dt><dd>{requestedSections.map(id => ANALYZER_SECTIONS[id]).join(', ') || 'None selected'}</dd></div>
        <div><dt>Requested sources</dt><dd>{requestedSources.map(id => ANALYZER_SOURCES[id].label).join(', ') || 'None requested'}</dd></div>
      </dl>
      <p role="status" className={isValid ? undefined : 'opportunity-analyzer-error'}>
        <strong>{isValid ? 'Valid configuration.' : 'Configuration needs attention.'}</strong>
        {!isValid && ` ${Object.values(errors).filter(Boolean).join(' ')}`}
      </p>
    </section>
  )
}

export default function OpportunityAnalyzerSetup({ provider, availability, busy = false, onAnalyze, onCancel } = {}) {
  const [draft, setDraft] = useState(createAnalyzerDraft)
  const dialog = useRef(null)
  const [touched, setTouched] = useState({})
  const result = buildAnalyzerConfiguration(draft)
  const readiness = getAnalysisReadiness(result, { provider, availability })
  const { errors, hostname } = result
  const manual = draft.sourceType === 'url'
  const update = (key, value) => setDraft(previous => ({ ...previous, [key]: value }))
  const reset = () => {
    setDraft(createAnalyzerDraft())
    setTouched({})
  }

  return (
    <section className="opportunity-analyzer-card" aria-labelledby="analyzer-input-title">
      <h2 id="analyzer-input-title">Analyze an Opportunity</h2>
      <p>Add an opportunity description or link to understand its requirements and discover how it aligns with your career goals.</p>

      <fieldset className="opportunity-analyzer-methods">
        <legend>Input method</legend>
        {Object.entries(methods).map(([id, label]) => (
          <label key={id}>
            <input type="radio" name="opportunity-input-method" value={id}
              checked={draft.sourceType === id} onChange={() => update('sourceType', id)} />
            {label}
          </label>
        ))}
      </fieldset>

      {manual && (
        <div className="opportunity-analyzer-field opportunity-analyzer-url-field">
          <label htmlFor="analyzer-url">Opportunity URL</label>
          <input id="analyzer-url" type="url" autoComplete="off" value={draft.url}
            aria-invalid={Boolean(touched.url && errors.url) || undefined}
            aria-describedby="analyzer-url-help analyzer-url-feedback"
            placeholder="https://example.com/opportunity"
            onChange={event => update('url', event.target.value)}
            onBlur={() => setTouched(previous => ({ ...previous, url: true }))} />
          <p id="analyzer-url-help">Automatic content extraction requires backend integration. This check verifies URL format and blocks common local addresses.</p>
          <p id="analyzer-url-feedback" role="status"
            className={touched.url && errors.url ? 'opportunity-analyzer-error' : undefined}>
            {hostname ? `Validated hostname: ${hostname}` : touched.url && errors.url}
          </p>
        </div>
      )}
      <OpportunityDescription value={draft.description} manual={manual}
        error={touched.description ? errors.description : ''}
        onChange={value => {
          update('description', value)
          setTouched(previous => ({ ...previous, description: true }))
        }} />

      <div className="opportunity-analyzer-field opportunity-analyzer-category">
        <label htmlFor="analyzer-category">Opportunity category</label>
        <select id="analyzer-category" value={draft.category} aria-describedby="analyzer-category-help"
          onChange={event => update('category', event.target.value)}>
          <option value="">Auto-detect (planned)</option>
          {Object.keys(EXPLORE_CATEGORY_DISCOVERY).map(id => <option value={id} key={id}>{categoryLabel(id)}</option>)}
        </select>
        <p id="analyzer-category-help">Auto-detection will be available with future analysis integration.</p>
      </div>

      <OptionalMetadata values={draft.metadata} onChange={(id, value) => {
        setDraft(previous => ({ ...previous, metadata: { ...previous.metadata, [id]: value } }))
      }} />
      <AnalysisOptions draft={draft} errors={errors} update={update} />
      <ConfigurationSummary {...result} onReset={() => {
        if (JSON.stringify(draft) !== JSON.stringify(createAnalyzerDraft())) dialog.current?.showModal()
        else reset()
      }} />

      <div className="opportunity-analyzer-action">
        <button type="button" disabled={busy || !onAnalyze || !readiness.canAnalyze} onClick={() => onAnalyze?.(draft)} aria-describedby="analyzer-action-help">
          <ScanSearch size={19} aria-hidden="true" />
          Analyze Opportunity
        </button>
        {busy && <button type="button" onClick={onCancel}>Cancel analysis</button>}
        <p
          id="analyzer-action-help"
          role="status"
          aria-live="polite"
        >
          {readiness.message}
        </p>
      </div>

      <dialog ref={dialog} className="opportunity-analyzer-card opportunity-analyzer-dialog"
        aria-labelledby="analyzer-reset-title" aria-describedby="analyzer-reset-help"
        onClose={event => {
          if (event.currentTarget.returnValue === 'reset') reset()
          event.currentTarget.returnValue = ''
        }}>
        <h2 id="analyzer-reset-title">Reset configuration?</h2>
        <p id="analyzer-reset-help">This clears the opportunity text, link, optional details, and selections entered on this page.</p>
        <form method="dialog">
          <button type="submit" value="cancel" autoFocus>Keep editing</button>
          <button type="submit" value="reset">Reset configuration</button>
        </form>
      </dialog>
    </section>
  )
}
