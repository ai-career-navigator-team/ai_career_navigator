import { useId, useState } from 'react'
import { analysisCareerLevels } from '../utils/analysisSettingsValidation'
import { getInternationalTargetId, internationalFormatCatalog, internationalRegions } from '../../create-cv/studio/templates/internationalFormatCatalog'
import { getIndustry, getSpecializations, searchIndustries, specialIndustries } from './industryCatalog'
import SearchableAnalysisSelect from './SearchableAnalysisSelect'

const marketNames = new Intl.DisplayNames(['en'], { type: 'region' })

export default function AnalysisSettings({ settings, errors, onChange }) {
  const [careerTouched, setCareerTouched] = useState(false)
  const fieldId = useId()
  const jobError = errors.jobTitle?.message
  const careerError = careerTouched ? errors.careerLevel?.message : undefined
  const industry = getIndustry(settings.industry)
  const specializationOptions = getSpecializations(settings.industry)
  const update = key => event => onChange({ [key]: event.target.value })
  const industryLabel = settings.industry === 'custom' && settings.customIndustry.trim()
    ? settings.customIndustry.trim() : industry?.label ?? specialIndustries.find(item => item.id === settings.industry)?.label
  const specializationLabel = settings.specialization === 'custom' && settings.customSpecialization.trim()
    ? settings.customSpecialization.trim() : specializationOptions.find(item => item.id === settings.specialization)?.label

  function selectIndustry(option, customValue) {
    const industryId = option?.industryId ?? option?.id ?? ''
    const sameIndustry = industryId === settings.industry &&
      (customValue === undefined || customValue.trim() === settings.customIndustry.trim())
    const patch = sameIndustry ? {} : {
      industry: industryId, specialization: '', customIndustry: '', customSpecialization: ''
    }
    if (customValue !== undefined) patch.customIndustry = customValue
    if (option?.industryId) {
      patch.specialization = option.id
      patch.customSpecialization = ''
    }
    onChange(patch)
  }

  function selectSpecialization(option, customValue) {
    const specialization = option?.id ?? ''
    if (specialization === settings.specialization && customValue === undefined) return
    onChange({ specialization, customSpecialization: customValue ?? '' })
  }

  return (
    <section className="analyze-cv-section" aria-labelledby="analyze-cv-settings">
      <h2 id="analyze-cv-settings">02. Analysis Settings</h2>
      <div className="analyze-cv-card analyze-cv-settings-grid">
        <label className="analyze-cv-field">
          <span id={fieldId + '-job-label'}>Target Job Title <small>Optional</small></span>
          <input type="text" name="target-job-title" placeholder="e.g. AI Product Manager"
            value={settings.jobTitle} onChange={update('jobTitle')}
            aria-labelledby={fieldId + '-job-label'} aria-invalid={Boolean(jobError)}
            aria-describedby={jobError ? fieldId + '-job' : undefined} />
          <span id={fieldId + '-job'} className="analyze-cv-field-error" aria-live="polite">{jobError}</span>
        </label>
        <SearchableAnalysisSelect label="Industry" placeholder="Select industry" searchPlaceholder="Search industries..."
          emptyMessage="No matching industries found." selectedLabel={industryLabel} error={errors.industry?.message}
          getOptions={searchIndustries} onSelect={selectIndustry} onCustom={value => selectIndustry({ id: 'custom' }, value)}
          isSelected={option => option.industryId
            ? settings.industry === option.industryId && settings.specialization === option.id
            : settings.industry === option.id} />
        {settings.industry === 'custom' && (
          <CustomAnalysisField id={fieldId + '-custom-industry'} name="custom-industry" label="Custom Industry" placeholder="Enter your industry"
            value={settings.customIndustry} error={errors.customIndustry?.message}
            onChange={event => {
              const customIndustry = event.target.value
              const changed = customIndustry.trim() !== settings.customIndustry.trim()
              onChange(changed ? { customIndustry, specialization: '', customSpecialization: '' } : { customIndustry })
            }} />
        )}
        {specializationOptions.length > 0 && (
          <SearchableAnalysisSelect key={settings.industry} label="Specialization" placeholder="Select specialization"
            searchPlaceholder="Search specializations..." emptyMessage="No matching specializations found."
            selectedLabel={specializationLabel} error={errors.specialization?.message}
            getOptions={query => specializationOptions.filter(item => item.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))}
            onSelect={selectSpecialization} onCustom={value => selectSpecialization({ id: 'custom' }, value)}
            isSelected={option => settings.specialization === option.id} />
        )}
        {settings.specialization === 'custom' && (
          <CustomAnalysisField id={fieldId + '-custom-specialization'} name="custom-specialization" label="Custom Specialization"
            placeholder="Enter your specialization" value={settings.customSpecialization}
            error={errors.customSpecialization?.message} onChange={update('customSpecialization')} />
        )}
        <label className="analyze-cv-field">
          <span id={fieldId + '-career-label'}>Career Level <small>Required</small></span>
          <select name="career-level" required value={settings.careerLevel}
            onBlur={() => setCareerTouched(true)} onChange={event => {
              setCareerTouched(true)
              update('careerLevel')(event)
            }} aria-labelledby={fieldId + '-career-label'} aria-invalid={Boolean(careerError)}
            aria-describedby={careerError ? fieldId + '-career' : undefined}>
            <option value="">Select career level</option>
            {analysisCareerLevels.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
          <span id={fieldId + '-career'} className="analyze-cv-field-error" aria-live="polite">{careerError}</span>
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

function CustomAnalysisField({ id, name, label, placeholder, value, error, onChange }) {
  return (
    <div className="analyze-cv-field">
      <label htmlFor={id}>{label} <small>Required</small></label>
      <input id={id} name={name}
        required placeholder={placeholder} value={value} onChange={onChange}
        aria-invalid={Boolean(error)} aria-describedby={error ? id + '-error' : undefined} />
      <span id={id + '-error'} className="analyze-cv-field-error" aria-live="polite">{error}</span>
    </div>
  )
}
