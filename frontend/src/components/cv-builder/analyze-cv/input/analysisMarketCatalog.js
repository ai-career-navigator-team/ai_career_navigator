import {
  getInternationalTargetId, internationalFormatCatalog, internationalRegions
} from '../../create-cv/studio/templates/internationalFormatCatalog.js'

// Presentation IDs are independent of group labels and never represent selectable markets.
const regionIds = {
  'North America': 'north-america',
  Europe: 'europe',
  Eurasia: 'eurasia',
  Asia: 'asia',
  'Central Asia': 'central-asia',
  Oceania: 'oceania',
  'Latin America': 'latin-america',
  Africa: 'africa',
  'Middle East': 'middle-east'
}
const marketNames = new Intl.DisplayNames(['en'], { type: 'region' })
const displayNames = { CV: 'Cabo Verde', europass: 'Europe (Europass)' }
const aliases = {
  US: ['USA', 'United States of America', 'U.S.', 'U.S.A.'],
  GB: ['UK', 'Great Britain', 'U.K.'],
  CV: ['Cape Verde'],
  europass: ['Europass']
}

function flagFor(code) {
  return String.fromCodePoint(...Array.from(code, letter => 0x1f1e6 + letter.charCodeAt(0) - 65))
}

export const analysisMarketGroups = Object.entries(regionIds)
  .filter(([label]) => internationalRegions.includes(label))
  .map(([label, id]) => ({
    id,
    label,
    options: internationalFormatCatalog.filter(template => template.internationalFormat.region === label)
      .map(template => {
        const marketId = getInternationalTargetId(template)
        return {
          id: marketId,
          label: displayNames[marketId] ?? marketNames.of(marketId),
          flag: flagFor(marketId === 'europass' ? 'EU' : marketId),
          kind: marketId === 'europass' ? 'format' : 'country',
          aliases: aliases[marketId] ?? []
        }
      })
  }))

const marketsById = new Map(analysisMarketGroups.flatMap(group => group.options.map(option => [option.id, option])))

export function getAnalysisMarket(id) {
  return marketsById.get(id)
}

export function searchAnalysisMarkets(query) {
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) return analysisMarketGroups

  const matches = text => text.toLocaleLowerCase().includes(needle)
  const exactId = getAnalysisMarket(needle.toUpperCase()) ?? getAnalysisMarket(needle)
  return analysisMarketGroups.map(group => ({
    ...group,
    options: group.options.filter(option => exactId ? option.id === exactId.id :
      [group.label, option.label, option.id, ...option.aliases].some(text => matches(text)))
  })).filter(group => group.options.length)
}
