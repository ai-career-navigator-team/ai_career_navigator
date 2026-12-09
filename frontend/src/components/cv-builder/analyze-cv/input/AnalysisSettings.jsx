import { useLocale } from '../../../../lib/locale'
import { cvLabel } from '../../cvLabels.js'
import { useId, useState } from 'react'
import { analysisCareerLevels } from '../utils/analysisSettingsValidation'
import { getAnalysisMarket, searchAnalysisMarkets } from './analysisMarketCatalog'
import { getIndustry, getSpecializations, searchIndustries, specialIndustries } from './industryCatalog'
import SearchableAnalysisSelect from './SearchableAnalysisSelect'

export default function AnalysisSettings({ settings, errors, onChange }) {
  const { t, locale } = useLocale()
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
      <h2 id="analyze-cv-settings">{t('02. Analysis Settings', '02. 分析设置')}</h2>
      <div className="analyze-cv-card analyze-cv-settings-grid">
        <label className="analyze-cv-field">
          <span id={fieldId + '-job-label'}>{t('Target Job Title','目标岗位')} <small>{t('Optional','可选')}</small></span>
          <input type="text" name="target-job-title" placeholder={t('e.g. AI Product Manager', '例如：AI 产品经理')}
            value={settings.jobTitle} onChange={update('jobTitle')}
            aria-labelledby={fieldId + '-job-label'} aria-invalid={Boolean(jobError)}
            aria-describedby={jobError ? fieldId + '-job' : undefined} />
          <span id={fieldId + '-job'} className="analyze-cv-field-error" aria-live="polite">{jobError}</span>
        </label>
        <SearchableAnalysisSelect label={t('Industry','行业')} placeholder={t('Select industry','选择行业')} searchPlaceholder={t('Search industries...', '搜索行业…')}
          emptyMessage={t('No matching industries found.', '没有符合条件的行业。')} selectedLabel={industryLabel} error={errors.industry?.message}
          getOptions={searchIndustries} onSelect={selectIndustry} onCustom={value => selectIndustry({ id: 'custom' }, value)}
          isSelected={option => option.industryId
            ? settings.industry === option.industryId && settings.specialization === option.id
            : settings.industry === option.id} />
        {settings.industry === 'custom' && (
          <CustomAnalysisField id={fieldId + '-custom-industry'} name="custom-industry" label={t('Custom Industry', '自定义行业')} placeholder={t('Enter your industry', '请输入行业')}
            value={settings.customIndustry} error={errors.customIndustry?.message}
            onChange={event => {
              const customIndustry = event.target.value
              const changed = customIndustry.trim() !== settings.customIndustry.trim()
              onChange(changed ? { customIndustry, specialization: '', customSpecialization: '' } : { customIndustry })
            }} />
        )}
        {specializationOptions.length > 0 && (
          <SearchableAnalysisSelect key={settings.industry} label={t('Specialization','专业方向')} placeholder={t('Select specialization','选择专业方向')}
            searchPlaceholder={t('Search specializations...', '搜索专业方向…')} emptyMessage={t('No matching specializations found.', '没有符合条件的专业方向。')}
            selectedLabel={specializationLabel} error={errors.specialization?.message}
            getOptions={query => specializationOptions.filter(item => item.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))}
            onSelect={selectSpecialization} onCustom={value => selectSpecialization({ id: 'custom' }, value)}
            isSelected={option => settings.specialization === option.id} />
        )}
        {settings.specialization === 'custom' && (
          <CustomAnalysisField id={fieldId + '-custom-specialization'} name="custom-specialization" label={t('Custom Specialization', '自定义专业方向')}
            placeholder={t('Enter your specialization', '请输入专业方向')} value={settings.customSpecialization}
            error={errors.customSpecialization?.message} onChange={update('customSpecialization')} />
        )}
        <label className="analyze-cv-field">
          <span id={fieldId + '-career-label'}>{t('Career Level','职业阶段')} <small>{t('Optional','可选')}</small></span>
          <select name="career-level" value={settings.careerLevel}
            onBlur={() => setCareerTouched(true)} onChange={event => {
              setCareerTouched(true)
              update('careerLevel')(event)
            }} aria-labelledby={fieldId + '-career-label'} aria-invalid={Boolean(careerError)}
            aria-describedby={careerError ? fieldId + '-career' : undefined}>
            <option value="">{t('Select career level','选择职业阶段')}</option>
            {analysisCareerLevels.map(({ id, label }) => <option key={id} value={id}>{cvLabel(label, locale)}</option>)}
          </select>
          <span id={fieldId + '-career'} className="analyze-cv-field-error" aria-live="polite">{careerError}</span>
        </label>
        <SearchableAnalysisSelect label={t('Target Country / Region','目标国家或地区')} placeholder={t('Select country or region','选择国家或地区')}
          searchPlaceholder={t('Search countries or regions...', '搜索国家或地区…')} emptyMessage={t('No matching countries or regions found.', '没有符合条件的国家或地区。')}
          description={t('Choose the market where you intend to apply for jobs.', '选择你打算求职的市场。')}
          selectedOption={getAnalysisMarket(settings.targetMarket)} error={errors.targetMarket?.message}
          getGroups={searchAnalysisMarkets} isSelected={option => settings.targetMarket === option.id}
          onSelect={option => onChange({ targetMarket: option?.id ?? '' })} />
      </div>
    </section>
  )
}

function CustomAnalysisField({ id, name, label, placeholder, value, error, onChange }) {
  const { t } = useLocale()
  return (
    <div className="analyze-cv-field">
      <label htmlFor={id}>{label} <small>{t('Optional', '可选')}</small></label>
      <input id={id} name={name}
        placeholder={placeholder} value={value} onChange={onChange}
        aria-invalid={Boolean(error)} aria-describedby={error ? id + '-error' : undefined} />
      <span id={id + '-error'} className="analyze-cv-field-error" aria-live="polite">{error}</span>
    </div>
  )
}
