import { selectOrganizationCategory } from './opportunityOrganizations.js'
export const STORAGE_KEY = 'opportunity-hub.organizations.v1'
export const LIMIT = 100
export function cleanOrganization(input) {
  if (!input || typeof input !== 'object') return null
  const result = {}
  for (const key of ['name','country','city','industry']) {
    const value = input[key] ?? ''
    if (typeof value !== 'string' || value.length > 160 || /[\p{Cc}\p{Cf}]/u.test(value)) return null
    result[key] = value.trim()
  }
  if (!result.name || !selectOrganizationCategory(input.category)) return null
  if (typeof input.website !== 'string' || input.website.length > 2048 || /[\s\\\p{Cc}]/u.test(input.website)) return null
  try {
    const url = new URL(input.website)
    if (!input.website.startsWith('https://') || url.protocol !== 'https:' || url.username || url.password || !url.hostname.includes('.')) return null
    result.website = url.href
  } catch { return null }
  return {...result, category:input.category, source:'user_provided'}
}
export function readOrganizations(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (raw === null) return {items:[], error:null}
    if (raw.length > 1000000) throw new Error()
    const data = JSON.parse(raw)
    if (data?.version !== 1 || !Array.isArray(data.items) || data.items.length > LIMIT) throw new Error()
    const ids = new Set()
    const items = data.items.map(item => {
      const clean = cleanOrganization(item)
      if (!clean || typeof item.id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(item.id) || ids.has(item.id) || typeof item.favorite !== 'boolean') throw new Error()
      ids.add(item.id)
      const notes = item.notes ?? ''
      if (typeof notes !== 'string' || notes.length > 2000 || /[\p{Cf}]/u.test(notes)) throw new Error()
      return {...clean,id:item.id,favorite:item.favorite,notes,...(typeof item.savedAt==='string'&&Number.isFinite(Date.parse(item.savedAt))?{savedAt:item.savedAt}:{})}
    })
    return {items,error:null}
  } catch { return {items:[],error:'Saved organizations cannot be read. Existing data has not been overwritten.'} }
}
export function changeOrganizations(storage, action) {
  const current = readOrganizations(storage)
  if (current.error) return current
  if (!action || typeof action !== 'object') return {...current,error:'Unsupported action.'}
  if (['favorite','remove','edit','notes'].includes(action.type) && !current.items.some(item => item.id === action.id)) return {...current,error:'Organization no longer exists.'}
  let items = current.items
  if (action.type === 'add') {
    const clean = cleanOrganization(action.input)
    if (!clean) return {...current,error:'Enter a name, category and valid HTTPS website.'}
    if (items.length >= LIMIT || items.some(item => item.website === clean.website)) return {...current,error:'Collection limit reached or website already saved.'}
    if (typeof action.id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(action.id) || items.some(item => item.id === action.id)) return {...current,error:'Invalid organization identifier.'}
    items = [...items,{...clean,id:action.id,favorite:false,savedAt:new Date().toISOString()}]
  } else if (action.type === 'favorite') items = items.map(item => item.id === action.id ? {...item,favorite:!item.favorite} : item)
  else if (action.type === 'edit') {
    const clean = cleanOrganization(action.input)
    if (!clean || items.some(item => item.id !== action.id && item.website === clean.website)) return {...current,error:'Invalid details or duplicate website.'}
    items = items.map(item => item.id === action.id ? {...item,...clean} : item)
  } else if (action.type === 'notes') {
    if (typeof action.notes !== 'string' || action.notes.length > 2000 || /[\p{Cf}]/u.test(action.notes)) return {...current,error:'Invalid notes.'}
    items = items.map(item => item.id === action.id ? {...item,notes:action.notes} : item)
  }
  else if (action.type === 'remove') items = items.filter(item => item.id !== action.id)
  else return {...current,error:'Unsupported action.'}
  try { storage.setItem(STORAGE_KEY,JSON.stringify({version:1,items})); return {items,error:null} }
  catch { return {...current,error:'Changes could not be saved.'} }
}
