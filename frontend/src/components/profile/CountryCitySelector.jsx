// ==========================================
// PROJECT: AI CAREER
// COMPONENT: Country City Selector
// PURPOSE: Dynamic country and city selection
// ==========================================

// Import React tools
import { useMemo, useEffect, useState } from 'react'

// Import geographical data
import { Country } from 'country-state-city'

// Import reusable dropdown
import CustomDropdown from '../common/CustomDropdown'


const cityLoaders = import.meta.glob('../../data/cities/*.json')

function CountryCitySelector({
  country = '',
  city = '',
  onCountryChange,
  onCityChange,
  disabled = false
}) {

  // 01. LOAD COUNTRY OPTIONS

  const countries = useMemo(() => {

    return Country.getAllCountries()
      .map(item => ({
        value: item.isoCode,
        label: item.name,
        flag: item.flag
      }))
      .sort((a, b) =>
        a.label.localeCompare(b.label)
      )

  }, [])


  // 02. LOAD CITY OPTIONS

  const [cityData, setCityData] = useState({ country: '', options: [] })
  const cities = cityData.country === country ? cityData.options : []

  useEffect(() => {
    let active = true

    async function loadCities() {
      try {
        const loader = cityLoaders[`../../data/cities/${country}.json`]
        const names = country && loader ? (await loader()).default : []
        const options = names
          .map(name => ({ value: name, label: name }))
          .sort((a, b) => a.label.localeCompare(b.label))

        if (active) setCityData({ country, options })
      } catch (error) {
        console.error('Unable to load cities', error)
        if (active) setCityData({ country, options: [] })
      }
    }

    loadCities()
    return () => { active = false }
  }, [country])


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
        label="Country"
        options={countries}
        value={country}
        onChange={handleCountryChange}
        placeholder="Select your country"
        searchable={true}
        disabled={disabled}
      />


      {/* City dropdown */}

      <CustomDropdown
        label="City"
        options={cities}
        value={city}
        onChange={onCityChange}
        placeholder={
          country
            ? 'Select or search your city'
            : 'Select a country first'
        }
        searchable={true}
        allowCustom={true}
        disabled={disabled || !country}
      />

    </>
  )
}

export default CountryCitySelector