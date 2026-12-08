import { DEMO_CAREER_CATALOG, searchCareerCatalog } from '../compare-careers/careerCatalogModel.js'
export function exploreCatalog({search='', category='all', sort='az'}={}, catalog=DEMO_CAREER_CATALOG) {
  const results=searchCareerCatalog(catalog,{search,category})
  return [...results].sort((a,b)=>sort==='za'?b.name.localeCompare(a.name):a.name.localeCompare(b.name))
}
