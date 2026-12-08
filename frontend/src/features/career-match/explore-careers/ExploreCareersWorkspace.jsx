import { useState } from 'react'
import { BriefcaseBusiness, Search, LayoutGrid, List } from 'lucide-react'
import { DEMO_CAREER_CATALOG, getCareerCategories } from '../compare-careers/careerCatalogModel.js'
import CareerDetails from './CareerDetails.jsx'
import { relatedCareers, filterAdvanced } from './exploreDetails.js'
import { exploreCatalog } from './exploreCatalog.js'
export default function ExploreCareersWorkspace(){
  const [search,setSearch]=useState('')
  const [category,setCategory]=useState('all')
  const [sort,setSort]=useState('az')
  const [view,setView]=useState('grid')
  const [keyword,setKeyword]=useState('')
  const [selected,setSelected]=useState(null)
  const careers=filterAdvanced(exploreCatalog({search,category,sort}),keyword)
  if(selected) return <CareerDetails career={selected} related={relatedCareers(selected,DEMO_CAREER_CATALOG)} onSelect={setSelected} onBack={()=>setSelected(null)}/>
  function clear(){setSearch('');setCategory('all');setSort('az');setKeyword('')}
  return <section className="explore-workspace" aria-label="Career catalog">
    <p className="explore-note">Demonstration catalog · {DEMO_CAREER_CATALOG.length} careers · {getCareerCategories().length} categories</p>
    <div className="explore-controls">
      <label htmlFor="explore-search">Search careers<span className="explore-search"><Search size={20} aria-hidden="true"/><input id="explore-search" type="search" placeholder="Search careers, industries or skills..." value={search} onChange={e=>setSearch(e.target.value)}/></span></label>
      <label htmlFor="explore-category">Category<select id="explore-category" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">All Categories</option>{getCareerCategories().map(c=><option key={c}>{c}</option>)}</select></label>
      <label htmlFor="explore-sort">Sort by<select id="explore-sort" value={sort} onChange={e=>setSort(e.target.value)}><option value="az">Name A–Z</option><option value="za">Name Z–A</option></select></label>
    </div>
    <details className="explore-advanced"><summary>Advanced Filters</summary><label htmlFor="explore-keyword">Career keyword</label><select id="explore-keyword" value={keyword} onChange={e=>setKeyword(e.target.value)}><option value="">All keywords</option>{[...new Set(DEMO_CAREER_CATALOG.flatMap(c=>c.keywords))].sort().map(k=><option key={k}>{k}</option>)}</select><p>Salary, country, experience, education, market demand and work arrangement filters require verified data and are not available yet.</p></details><div className="explore-toolbar"><p role="status">{careers.length} {careers.length===1?'career':'careers'} found</p><div className="explore-actions"><button type="button" onClick={clear}>Clear Filters</button><button type="button" aria-label="Grid view" aria-pressed={view==='grid'} onClick={()=>setView('grid')}><LayoutGrid aria-hidden="true" size={20}/></button><button type="button" aria-label="List view" aria-pressed={view==='list'} onClick={()=>setView('list')}><List aria-hidden="true" size={20}/></button></div></div>
    {careers.length ? <div className={`explore-results explore-results--${view}`}>{careers.map(c=><article className="explore-card" key={c.id}><BriefcaseBusiness size={28} aria-hidden="true"/><div><h2>{c.name}</h2><p className="explore-category">{c.category}</p><p>{c.description}</p>{c.keywords.length>0&&<ul className="explore-keywords" aria-label="Career keywords">{c.keywords.map(k=><li key={k}>{k}</li>)}</ul>}<button type="button" onClick={()=>setSelected(c)} aria-label={`View details for ${c.name}`}>View Details</button></div></article>)}</div>:<div className="explore-empty"><h2>No careers found</h2><p>Try another keyword or category.</p><button type="button" onClick={clear}>Reset Search</button></div>}
  </section>
}
