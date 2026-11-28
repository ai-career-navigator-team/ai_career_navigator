import { careerLevels } from '../../careerLevels'
import { getInternationalTargetId, internationalFormatCatalog, internationalRegions } from '../../create-cv/studio/templates/internationalFormatCatalog'
import { industryCatalog } from './industryCatalog'

const marketNames = new Intl.DisplayNames(['en'], { type: 'region' })

export default function AnalysisSettings({ settings, onChange }) {
  const industry = industryCatalog.find(item => item.id === settings.industry)
  const update = key => event => onChange({ [key]: event.target.value })

  function updateIndustry(event) {
    onChange({
      industry: event.target.value,
      specialization: '',
      customIndustry: '',
      customSpecialization: ''
    })
  }

  return (
    <section className="analyze-cv-section" aria-labelledby="analyze-cv-settings">
      <h2 id="analyze-cv-settings">02. Analysis Settings</h2>
      <div className="analyze-cv-card analyze-cv-settings-grid">
        <label className="analyze-cv-field">
          <span>Target Job Title <small>Optional</small></span>
          <input type="text" name="target-job-title" placeholder="e.g. AI Product Manager"
            value={settings.jobTitle} onChange={update('jobTitle')} />
        </label>
        <label className="analyze-cv-field">
          <span>Industry <small>Optional</small></span>
          <select name="industry" value={settings.industry} onChange={updateIndustry}>
            <option value="">Select industry</option>
            <option value="general">General</option>
            {industryCatalog.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            <option value="custom">Custom industry</option>
          </select>
        </label>
        {settings.industry === 'custom' && (
          <label className="analyze-cv-field">
            <span>Custom Industry <small>Optional</small></span>
            <input name="custom-industry" value={settings.customIndustry} onChange={update('customIndustry')} />
          </label>
        )}
        {settings.industry && (
          <label className="analyze-cv-field">
            <span>Specialization <small>Optional</small></span>
            <select name="specialization" value={settings.specialization} onChange={event =>
              onChange({ specialization: event.target.value, customSpecialization: '' })
            }>
              <option value="">Select specialization</option>
              <option value="general">General</option>
              {industry?.specializations.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              <option value="custom">Custom specialization</option>
            </select>
          </label>
        )}
        {settings.specialization === 'custom' && (
          <label className="analyze-cv-field">
            <span>Custom Specialization <small>Optional</small></span>
            <input name="custom-specialization" value={settings.customSpecialization} onChange={update('customSpecialization')} />
          </label>
        )}
        <label className="analyze-cv-field">
          <span>Career Level <small>Required</small></span>
          <select name="career-level" required value={settings.careerLevel} onChange={update('careerLevel')}>
            <option value="">Select career level</option>
            {careerLevels.map(level => <option key={level}>{level}</option>)}
          </select>
        </label>
        <label className="analyze-cv-field">
          <span>Target Country / Region <small>Optional</small></span>
          <select name="target-market" value={settings.targetMarket} onChange={update('targetMarket')}>
            <option value="">Select country or region</option>
            {internationalRegions.map(region => (
              <optgroup key={region} label={region}>
                {internationalFormatCatalog.filter(template => template.internationalFormat.region === region).map(template => {
                  const id = getInternationalTargetId(template)
                  return <option key={id} value={id}>{id === 'europass' ? 'Europass (regional format)' : marketNames.of(id)}</option>
                })}
              </optgroup>
            ))}
          </select>
        </label>
      </div>
    </section>
  )
}
