const selectors = [
  { label: 'Industry', placeholder: 'Select industry' },
  { label: 'Career Level', placeholder: 'Select career level', required: true },
  { label: 'Target Country / Region', placeholder: 'Select country or region' }
]

export default function AnalysisSettings() {
  return (
    <section className="analyze-cv-section" aria-labelledby="analyze-cv-settings">
      <h2 id="analyze-cv-settings">02. Analysis Settings</h2>
      <div className="analyze-cv-card analyze-cv-settings-grid">
        <label className="analyze-cv-field">
          <span>Target Job Title <small>Optional</small></span>
          <input type="text" name="target-job-title" placeholder="e.g. AI Product Manager" />
        </label>
        {selectors.map(({ label, placeholder, required }) => (
          <label key={label} className="analyze-cv-field">
            <span>{label} <small>{required ? 'Required' : 'Optional'}</small></span>
            <select required={required} defaultValue="" disabled>
              <option value="">{placeholder}</option>
            </select>
          </label>
        ))}
      </div>
    </section>
  )
}
