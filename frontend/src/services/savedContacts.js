import {selectContactCategory} from './organizationContacts.js'
export const CONTACT_KEY='opportunity-hub.contacts.v1'
const idOk=v=>typeof v==='string' && /^[a-zA-Z0-9-]{1,80}$/.test(v)
export function cleanContact(v){
  if(!v || !idOk(v.id) || !idOk(v.organizationId) || !selectContactCategory(v.category) || typeof v.favorite!=='boolean') return null
  const result={id:v.id,organizationId:v.organizationId,category:v.category,favorite:v.favorite}
  for(const [key,max] of [['name',160],['role',160],['location',160],['notes',2000],['source',2048]]){
    const value=v[key]??''
    if(typeof value!=='string'||value.length>max||[...value].some(ch=>/\p{Cf}/u.test(ch)||(ch.codePointAt(0)<32&&ch!=='\t'&&ch!=='\n')||ch.codePointAt(0)===127)) return null
    result[key]=value.trim()
  }
  if(!result.name||!result.role||!result.source) return null
  try {const url=new URL(result.source);if(!result.source.startsWith('https://')||url.username||url.password||!url.hostname.includes('.')||/[\s\\]/u.test(result.source))return null;result.source=url.href}catch{return null}
  if(typeof v.savedAt==='string'&&Number.isFinite(Date.parse(v.savedAt)))result.savedAt=v.savedAt
  return result
}
export function readContacts(storage){
  try{const raw=storage.getItem(CONTACT_KEY);if(raw===null)return {items:[],error:null};if(raw.length>1000000)throw Error();const data=JSON.parse(raw);if(data.version!==1||!Array.isArray(data.items)||data.items.length>200)throw Error();const items=data.items.map(cleanContact);if(items.some(v=>!v)||new Set(items.map(v=>v.id)).size!==items.length)throw Error();return {items,error:null}}catch{return {items:[],error:'Contact storage unavailable or invalid.'}}
}
export function changeContacts(storage,action){
  const state=readContacts(storage);if(state.error)return state
  const fail=()=>({...state,error:'Contact change rejected or could not be saved.'})
  const items=[...state.items];const index=items.findIndex(v=>v.id===action?.id)
  if(action?.type==='add'||action?.type==='edit'){
    const record=cleanContact(action.record);if(!record)return fail()
    if(action.type==='add'){if(items.length>=200||items.some(v=>v.id===record.id))return fail();record.savedAt=new Date().toISOString();items.push(record)}
    else {if(index<0||JSON.stringify(items[index])!==JSON.stringify(action.expected)||record.id!==items[index].id||record.organizationId!==items[index].organizationId)return fail();delete record.savedAt;if(items[index].savedAt)record.savedAt=items[index].savedAt;items[index]={...record,favorite:items[index].favorite}}
  }else if(index>=0&&items[index].organizationId===action.organizationId){if(action.type==='remove')items.splice(index,1);else if(action.type==='favorite')items[index]={...items[index],favorite:!items[index].favorite};else return fail()}else return fail()
  try{storage.setItem(CONTACT_KEY,JSON.stringify({version:1,items}));return {items,error:null}}catch{return fail()}
}
