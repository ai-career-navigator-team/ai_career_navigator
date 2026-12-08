import { readApplications } from './applicationTracker.js'
import { readOpportunities } from './savedOpportunities.js'
import { readOrganizations } from './savedOrganizations.js'
import { readContacts } from './savedContacts.js'
import { readDrafts } from './networkingDrafts.js'

export function readDashboardCounts(storage) {
  const count = reader => {
    const state = reader(storage)
    return state.error ? null : state.items.length
  }
  return { opportunities: count(readOpportunities), organizations: count(readOrganizations), contacts: count(readContacts), messages: count(readDrafts), applications: count(readApplications), interviews: (() => { const state = readApplications(storage); return state.error ? null : state.items.filter(item => item.status === 'Interview').length })() }
}
