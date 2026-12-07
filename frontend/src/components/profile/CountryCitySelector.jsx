// ==========================================
// PROJECT: AI CAREER
// COMPONENT: Country City Selector
// PURPOSE: Dynamic country and city selection
// ==========================================

// Import React tools
import { useEffect, useMemo, useState } from 'react'

// Import geographical data
import { Country } from 'country-state-city'

// Import reusable dropdown
import { useLocale } from '../../lib/locale.js'
import CustomDropdown from '../common/CustomDropdown'

const cityLoaders = import.meta.glob('../../data/cities/*.json', { import: 'default' })

function CountryCitySelector({
  country = '',
  city = '',
  onCountryChange,
  onCityChange,
  disabled = false
}) {

  const { t, locale } = useLocale()

  // 01. LOAD COUNTRY OPTIONS

  const countries = useMemo(() => {

    const names = new Intl.DisplayNames([locale], { type: 'region' })
    return Country.getAllCountries()
      .map(item => ({
        value: item.isoCode,
        label: names.of(item.isoCode) ?? item.name,
        sourceLabel: item.name,
        flag: item.flag
      }))
      .sort((a, b) =>
        a.label.localeCompare(b.label)
      )

  }, [locale])


  // 02. LOAD CITY OPTIONS

  const countryCode = countries.find(({ value, label, sourceLabel }) =>
    [value, label, sourceLabel].some(name => name.toLowerCase() === country.toLowerCase())
  )?.value
  const loadCities = cityLoaders[`../../data/cities/${countryCode}.json`]
  const [cityData, setCityData] = useState(null)
  const countryData = cityData?.countryCode === countryCode ? cityData : null
  const cities = countryData?.options ?? []

  useEffect(() => {
    if (!loadCities) return
    let active = true
    loadCities().then(names => {
      if (active) setCityData({ countryCode, options: [...names].sort((a, b) => a.localeCompare(b))
        .map(name => ({ value: name, label: name })) })
    }).catch(() => {
      if (active) setCityData({ countryCode, failed: true })
    })
    return () => { active = false }
  }, [countryCode, loadCities])


  // 03. HANDLE COUNTRY CHANGE

  function handleCountryChange(value) {

    if (value === country) return

    onCountryChange(value)

    // Reset city when country changes
    onCityChange('')

  }


  // 04. COUNTRY AND CITY INTERFACE

  return (
    <>

      {/* Country dropdown */}

      <CustomDropdown
        label={t('Country', '国家')}
        options={countries}
        value={country}
        onChange={handleCountryChange}
        placeholder={t('Select your country', '选择国家')}
        searchable={true}
        disabled={disabled}
      />


      {/* City dropdown */}

      <CustomDropdown
        label={t('City', '城市')}
        options={cities}
        value={city}
        onChange={onCityChange}
        placeholder={
          country
            ? t('Select or search your city', '选择或搜索城市')
            : t('Select a country first', '请先选择国家')
        }
        searchable={true}
        allowCustom={true}
        disabled={disabled || !country}
      />
      {loadCities && !countryData && <p role="status">{t('Loading city suggestions…', '正在加载城市建议…')}</p>}
      {countryData?.failed && <p role="status">{t('City suggestions are unavailable. You can enter your city manually.', '城市建议暂不可用，你可以手动输入城市。')}</p>}

    </>
  )
}

export default CountryCitySelector
