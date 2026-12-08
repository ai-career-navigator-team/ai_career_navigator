export const CONTACT_CATEGORIES = Object.freeze([
  ['hr','HR & Talent Acquisition','Human resources and talent teams.'],
  ['recruiters','Recruiters','Recruitment and hiring opportunities.'],
  ['leadership','CEOs & Founders','Executive leadership and entrepreneurship.'],
  ['hiring','Hiring Managers','Team leaders and hiring managers.'],
  ['research','Professors & Researchers','Academic and research connections.'],
  ['admissions','Admissions Officers','Admissions and scholarship guidance.'],
  ['programs','Program Coordinators','Programs, events and initiatives.'],
  ['other','Other Professionals','Other professional connections.']
].map(([id,label,description])=>Object.freeze({id,label,description})))
export function selectContactCategory(id) {
  return CONTACT_CATEGORIES.find(category=>category.id===id) ?? null
}
export function filterContacts(items,category='') {
  if (!Array.isArray(items) || (category!=='' && !selectContactCategory(category))) return []
  return items.filter(item=>item && selectContactCategory(item.category) && (!category || item.category===category))
}

export function preparePeopleSearch(organization, name='', category='') {
  if (typeof organization !== 'string' || typeof name !== 'string' || organization.length>160 || name.length>160 || /[\p{Cc}\p{Cf}]/u.test(organization+name) || !organization.trim()) return null
  const selected=selectContactCategory(category)
  if (category!=='' && !selected) return null
  const query=[organization.trim(),name.trim(),selected?.label ?? 'professional profiles'].filter(Boolean).join(' ')
  const google=new URL('https://www.google.com/search')
  google.searchParams.set('q',query)
  const profiles=new URL('https://www.google.com/search')
  profiles.searchParams.set('q','site:linkedin.com/in/ '+query)
  return {query,google:google.href,profiles:profiles.href}
}
