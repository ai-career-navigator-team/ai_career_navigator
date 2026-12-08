export const MESSAGE_TYPES = Object.freeze([
  {id:'introduce',label:'Introduce Myself',description:'Make a professional introduction.'},
  {id:'internship',label:'Ask Internship',description:'Ask about internship opportunities.'},
  {id:'referral',label:'Request Referral',description:'Request a professional referral.'},
  {id:'scholarship',label:'Ask Scholarships',description:'Ask about scholarship opportunities.'},
  {id:'advice',label:'Career Advice',description:'Request guidance on your career.'},
  {id:'follow-up',label:'Follow Up',description:'Continue a previous conversation.'}
].map(Object.freeze))
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(id)
export function networkingUrl(contactId) {
  return '/job-finder/networking' + (validId(contactId) ? '?' + new URLSearchParams({contact:contactId}) : '')
}
export function resolveNetworkingContact(params, contacts, organizations) {
  const ids = params.getAll('contact')
  if (!ids.length) return {contact:null,error:null}
  if (ids.length !== 1 || !validId(ids[0])) return {contact:null,error:'Invalid contact selection.'}
  const contact = contacts.find(c=>c.id===ids[0] && organizations.some(o=>o.id===c.organizationId))
  return contact ? {contact,error:null} : {contact:null,error:'Saved contact or organization unavailable.'}
}
