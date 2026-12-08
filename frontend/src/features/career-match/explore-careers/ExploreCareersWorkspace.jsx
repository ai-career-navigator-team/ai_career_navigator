import DiscoveryPanel from './DiscoveryPanel.jsx'
import { useUser } from '../../../context/UserContext'
import { Link } from 'react-router-dom'
import { savedCareerRepository, getSavedCareerStorageKey } from '../my-matches/savedCareerRepository.js'
import { toggleExploreSelection, comparisonUrl } from './exploreIntegration.js'
import { moduleLinks } from './moduleLinks.js'
import { useState } from 'react'
import { BriefcaseBusiness, Search, LayoutGrid, List } from 'lucide-react'
import { DEMO_CAREER_CATALOG, getCareerCategories } from '../compare-careers/careerCatalogModel.js'
import CareerDetails from './CareerDetails.jsx'
import { relatedCareers, filterAdvanced } from './exploreDetails.js'
import { exploreCatalog } from './exploreCatalog.js'
export default function ExploreCareersWorkspace(){
 const {profile}=useUser()
 return <ScopedExplore key={getSavedCareerStorageKey(profile)} profile={profile}/>
}
function ScopedExplore({profile}) {
  const [search,setSearch]=useState('')
  const [category,setCategory]=useState('all')
  const [sort,setSort]=useState('az')
  const [view,setView]=useState('grid')
  const [keyword,setKeyword]=useState('')
  const [favoritesOnly,setFavoritesOnly]=useState(false)
  const [saved,setSaved]=useState(()=>{try{return {ids:savedCareerRepository.list(profile),error:''}}catch{return {ids:[],error:'Favorites could not be loaded.'}}})
  const [compareIds,setCompareIds]=useState([])
  const [message,setMessage]=useState('')
  function toggleFavorite(id){try{const ids=savedCareerRepository.list(profile);const next=ids.includes(id)?savedCareerRepository.remove(profile,id):savedCareerRepository.save(profile,id);setSaved({ids:next,error:''})}catch{setSaved(previous=>({...previous,error:'Favorites could not be updated.'}))}}
  function toggleCompare(id){const next=toggleExploreSelection(compareIds,id,DEMO_CAREER_CATALOG);setCompareIds(next.ids);setMessage(next.message)}
  const [selected,setSelected]=useState(null)
  const careers=filterAdvanced(exploreCatalog({search,category,sort}),keyword).filter(c=>!favoritesOnly||saved.ids.includes(c.id))
  if(selected) return <CareerDetails career={selected} related={relatedCareers(selected,DEMO_CAREER_CATALOG)} onSelect={setSelected} onBack={()=>setSelected(null)} favorite={saved.ids.includes(selected.id)} onFavorite={()=>toggleFavorite(selected.id)} compared={compareIds.includes(selected.id)} onCompare={()=>toggleCompare(selected.id)} message={saved.error||message}/>
  function clear(){setSearch('');setCategory('all');setSort('az');setKeyword('');setFavoritesOnly(false)}
  return <section className="explore-workspace" aria-label="Career catalog">
    <DiscoveryPanel onSelect={setSelected}/><p className="explore-note">Demonstration catalog · {DEMO_CAREER_CATALOG.length} careers · {getCareerCategories().length} categories</p>
    <div className="explore-controls">
      <label htmlFor="explore-search">Search careers<span className="explore-search"><Search size={20} aria-hidden="true"/><input id="explore-search" type="search" placeholder="Search careers, industries or skills..." value={search} onChange={e=>setSearch(e.target.value)}/></span></label>
      <label htmlFor="explore-category">Category<select id="explore-category" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">All Categories</option>{getCareerCategories().map(c=><option key={c}>{c}</option>)}</select></label>
      <label htmlFor="explore-sort">Sort by<select id="explore-sort" value={sort} onChange={e=>setSort(e.target.value)}><option value="az">Name A–Z</option><option value="za">Name Z–A</option></select></label>
    </div>
    <details className="explore-advanced"><summary>Advanced Filters</summary><label htmlFor="explore-keyword">Career keyword</label><select id="explore-keyword" value={keyword} onChange={e=>setKeyword(e.target.value)}><option value="">All keywords</option>{[...new Set(DEMO_CAREER_CATALOG.flatMap(c=>c.keywords))].sort().map(k=><option key={k}>{k}</option>)}</select><p>Salary, country, experience, education, market demand and work arrangement filters require verified data and are not available yet.</p></details><div className="explore-integration"><label><input type="checkbox" checked={favoritesOnly} onChange={e=>setFavoritesOnly(e.target.checked)}/> Favorites only</label><p role="status">{saved.error||message}</p><p>{compareIds.length} of 3 careers selected</p><div className="explore-actions">{compareIds.map(id=><button key={id} type="button" onClick={()=>toggleCompare(id)}>Remove {DEMO_CAREER_CATALOG.find(c=>c.id===id)?.name}</button>)}{compareIds.length>=2?<Link className="explore-module-link" to={comparisonUrl(compareIds)}>Compare selected careers</Link>:<span>Select at least two careers to compare.</span>}<button type="button" onClick={()=>{setCompareIds([]);setMessage('Selection cleared.')}}>Clear selection</button></div><nav aria-label="Related modules" className="explore-actions">{moduleLinks.map(m=><Link className="explore-module-link" key={m.path} to={m.path}>{m.label}</Link>)}</nav></div><div className="explore-toolbar"><p role="status">{careers.length} {careers.length===1?'career':'careers'} found</p><div className="explore-actions"><button type="button" onClick={clear}>Clear Filters</button><button type="button" aria-label="Grid view" aria-pressed={view==='grid'} onClick={()=>setView('grid')}><LayoutGrid aria-hidden="true" size={20}/></button><button type="button" aria-label="List view" aria-pressed={view==='list'} onClick={()=>setView('list')}><List aria-hidden="true" size={20}/></button></div></div>
    {careers.length ? <div className={`explore-results explore-results--${view}`}>{careers.map(c=><article className="explore-card" key={c.id}><BriefcaseBusiness size={28} aria-hidden="true"/><div><h2>{c.name}</h2><p className="explore-category">{c.category}</p><p>{c.description}</p>{c.keywords.length>0&&<ul className="explore-keywords" aria-label="Career keywords">{c.keywords.map(k=><li key={k}>{k}</li>)}</ul>}<button type="button" onClick={()=>setSelected(c)} aria-label={`View details for ${c.name}`}>View Details</button><div className="explore-actions"><button type="button" aria-pressed={saved.ids.includes(c.id)} aria-label={`${saved.ids.includes(c.id)?'Saved':'Save career'} — ${c.name}`} onClick={()=>toggleFavorite(c.id)}>{saved.ids.includes(c.id)?'Saved':'Save career'}</button><button type="button" aria-pressed={compareIds.includes(c.id)} aria-label={`${compareIds.includes(c.id)?'Selected':'Compare'} — ${c.name}`} onClick={()=>toggleCompare(c.id)}>{compareIds.includes(c.id)?'Selected':'Compare'}</button></div></div></article>)}</div>:<div className="explore-empty"><h2>No careers found</h2><p>Try another keyword or category.</p><button type="button" onClick={clear}>Reset Search</button></div>}
  </section>
}
