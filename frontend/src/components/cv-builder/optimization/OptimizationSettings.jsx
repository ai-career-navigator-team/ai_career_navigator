import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, RotateCcw, Sparkles } from 'lucide-react'
import { analysisMarketGroups, getAnalysisMarket } from '../analyze-cv/input/analysisMarketCatalog'
import { documentLocales } from '../create-cv/studio/international/documentLocales'
import { CVDialog } from '../my-cvs/CVManagementDialog'
import { availableOptimizationSections, defaults, goals, industries, levels, preferences, sections, styles } from './settingsOptions'

const instructionLimit = 1000
const industryLimit = 80
const labelFor = (options, value) => options.find(([id]) => id === value)?.[1]
const toggle = (values, id) => values.includes(id) ? values.filter(value => value !== id) : [...values, id]

function Choice({ name, label, options, value, onChange }) {
  const description = options.find(([id]) => id === value)?.[2]
  return (
    <label className="optimize-settings-field">
      <span>{label}</span>
      <select name={name} value={value} onChange={event => onChange(event.target.value)}
        aria-describedby={description ? `optimize-${name}-description` : undefined}>
        {options.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
      </select>
      {description && <small id={`optimize-${name}-description`}>{description}</small>}
    </label>
  )
}

function SettingsGroup({ title, children }) {
  return <fieldset className="optimize-cv-panel optimize-settings-group"><legend>{title}</legend>{children}</fieldset>
}

export default function OptimizationSettings({ selection, settings, onChange, onBack }) {
  const heading = useRef(null)
  const resetButton = useRef(null)
  const [resetOpen, setResetOpen] = useState(false)
  useEffect(() => { heading.current?.focus() }, [])

  const saved = selection.source === 'saved'
  const cvName = saved ? selection.record.title || 'Untitled CV' : selection.file.name
  const available = saved ? availableOptimizationSections(selection.record) : sections.map(([id]) => id)
  const selected = settings.sections === null && saved ? available
    : (settings.sections ?? []).filter(id => available.includes(id))
  const missingIndustry = settings.industry === 'custom' && !settings.customIndustry.trim()
  const instructionsTooLong = settings.instructions.length > instructionLimit
  const update = name => value => onChange(previous => ({ ...previous, [name]: value }))

  function closeReset() {
    setResetOpen(false)
    requestAnimationFrame(() => resetButton.current?.focus())
  }

  const summary = [
    ['Selected CV', cvName],
    ['Optimization goal', labelFor(goals, settings.goal)],
    ['Optimization level', labelFor(levels, settings.level)],
    ['Target industry', settings.industry === 'custom' ? settings.customIndustry.trim() || 'Custom industry required' : labelFor(industries, settings.industry)],
    ['Target market', getAnalysisMarket(settings.market)?.label ?? 'General international'],
    ['Output language', documentLocales[settings.language]?.name ?? 'Keep Original Language'],
    ['Writing style', labelFor(styles, settings.style)],
    ['Selected sections', selected.map(id => labelFor(sections, id)).join(', ') || 'None selected'],
    ['Additional preferences', preferences.filter(([id]) => settings.preferences.includes(id)).map(([, label]) => label).join(', ') || 'None selected']
  ]

  return (
    <section className="optimize-cv" aria-labelledby="optimization-settings-title">
      <button type="button" className="cv-builder-back-button optimize-cv-back" onClick={onBack}>
        <ArrowLeft size={18} aria-hidden="true" /> Back
      </button>
      <header className="optimize-cv-hero">
        <h1 id="optimization-settings-title" tabIndex={-1} ref={heading}>Optimization Settings</h1>
        <p>Choose how you’d like to improve your CV.</p>
      </header>

      <div className="optimize-settings-layout">
        <div className="optimize-settings-fields">
          <SettingsGroup title="Goal and writing style">
            <div className="optimize-settings-grid">
              <Choice name="goal" label="Optimization goal" options={goals} value={settings.goal} onChange={update('goal')} />
              <Choice name="level" label="Optimization level" options={levels} value={settings.level} onChange={update('level')} />
              <Choice name="style" label="Writing style" options={styles} value={settings.style} onChange={update('style')} />
            </div>
          </SettingsGroup>

          <SettingsGroup title="Industry, market and language">
            <div className="optimize-settings-grid">
              <Choice name="industry" label="Target industry" options={industries} value={settings.industry} onChange={update('industry')} />
              {settings.industry === 'custom' && (
                <label className="optimize-settings-field">
                  <span>Custom industry</span>
                  <input value={settings.customIndustry} maxLength={industryLimit} required aria-invalid={missingIndustry}
                    aria-describedby="optimize-industry-error" onChange={event => update('customIndustry')(event.target.value)} />
                  <small id="optimize-industry-error">{missingIndustry ? 'Enter your industry.' : `Up to ${industryLimit} characters.`}</small>
                </label>
              )}
              <label className="optimize-settings-field">
                <span>Target market</span>
                <select name="market" value={settings.market} onChange={event => update('market')(event.target.value)}>
                  <option value="international">General international</option>
                  {analysisMarketGroups.map(group => (
                    <optgroup key={group.id} label={group.label}>
                      {group.options.map(market => <option key={market.id} value={market.id}>{market.label}</option>)}
                    </optgroup>
                  ))}
                </select>
              </label>
              <Choice name="language" label="CV language" options={[
                ['original', 'Keep Original Language'], ...Object.entries(documentLocales).map(([id, entry]) => [id, entry.name])
              ]} value={settings.language} onChange={update('language')} />
            </div>
          </SettingsGroup>

          <SettingsGroup title="Sections to optimize">
            <p>{saved ? 'Choose from the sections with content in your saved CV.'
              : 'Choose the sections you want to improve. Uploaded sections have not been detected.'}</p>
            <div className="optimize-cv-actions">
              <button type="button" onClick={() => update('sections')(available)} disabled={selected.length === available.length}>Select All</button>
              <button type="button" onClick={() => update('sections')([])} disabled={!selected.length}>Clear All</button>
            </div>
            {available.length > 0 && (
              <div className="optimize-settings-grid">
                {sections.filter(([id]) => available.includes(id)).map(([id, label]) => (
                  <label key={id} className="optimize-settings-check">
                    <input type="checkbox" checked={selected.includes(id)} aria-describedby="optimize-sections-status"
                      onChange={() => update('sections')(toggle(selected, id))} />
                    {label}
                  </label>
                ))}
              </div>
            )}
            <p id="optimize-sections-status" role="status">
              {selected.length ? `${selected.length} selected` : available.length
                ? 'Select at least one section.' : 'This CV has no sections with content to optimize. Go back to choose another CV.'}
            </p>
          </SettingsGroup>

          <SettingsGroup title="Additional preferences">
            <div className="optimize-settings-grid">
              {preferences.map(([id, label]) => (
                <label key={id} className="optimize-settings-check">
                  <input type="checkbox" checked={settings.preferences.includes(id)}
                    onChange={() => update('preferences')(toggle(settings.preferences, id))} />
                  {label}
                </label>
              ))}
            </div>
            <p>Factual information is always preserved. Optimization must never invent qualifications, achievements, skills or experience.</p>
          </SettingsGroup>

          <SettingsGroup title="Custom Instructions">
            <label className="optimize-settings-field">
              <span>{settings.goal === 'custom' ? 'Describe your optimization goal (optional)' : 'Additional instructions (optional)'}</span>
              <textarea rows={4} maxLength={instructionLimit} value={settings.instructions}
                aria-invalid={instructionsTooLong} aria-describedby="optimize-instructions-status"
                onChange={event => update('instructions')(event.target.value)} />
              <small id="optimize-instructions-status">
                {settings.instructions.length} / {instructionLimit} characters{instructionsTooLong && ' · Shorten your instructions.'}
              </small>
            </label>
          </SettingsGroup>
        </div>

        <aside className="optimize-cv-panel optimize-settings-summary" aria-labelledby="optimize-settings-summary">
          <h2 id="optimize-settings-summary">Settings Summary</h2>
          <dl>{summary.map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd dir="auto">{value}</dd></div>
          ))}</dl>
          <div className="optimize-cv-actions">
            <button type="button" ref={resetButton} onClick={() => setResetOpen(true)} aria-haspopup="dialog">
              <RotateCcw size={16} aria-hidden="true" /> Reset to Defaults
            </button>
          </div>
        </aside>
      </div>

      <footer className="optimize-cv-panel">
        <div className="optimize-cv-actions">
          <button type="button" className="optimize-cv-primary" disabled aria-describedby="optimize-workflow-status">
            <Sparkles size={16} aria-hidden="true" /> Optimize CV
          </button>
        </div>
        <p id="optimize-workflow-status">Optimize CV will be available when the optimization workflow is implemented.</p>
      </footer>

      {resetOpen && (
        <CVDialog label="Reset optimization settings" onClose={closeReset}>
          <h2>Reset to Defaults?</h2>
          <p>Your optimization preferences will return to their default values.</p>
          <div className="optimize-cv-actions">
            <button type="button" onClick={closeReset}>Cancel</button>
            <button type="button" onClick={() => { onChange(defaults); closeReset() }}>Reset settings</button>
          </div>
        </CVDialog>
      )}
    </section>
  )
}
