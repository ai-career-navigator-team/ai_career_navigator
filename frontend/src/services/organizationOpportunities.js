import { cleanOrganization } from './savedOrganizations.js'
import { buildOpportunityExploreUrl } from './opportunityHubNavigation.js'
const categories = Object.freeze({companies:['jobs','internships','hackathons'],universities:['scholarships','academic-programs','summer-schools','winter-schools','exchange-programs','research'],research:['research','internships','jobs'],nonprofits:['volunteering','internships','jobs'],government:['jobs','internships','scholarships'],international:['jobs','internships','volunteering'],training:['academic-programs','summer-schools','winter-schools'],associations:['events-conferences','competitions','volunteering']})
const labels = {'jobs':'Jobs','internships':'Internships','hackathons':'Hackathons','scholarships':'Scholarships','academic-programs':'Academic Programs','summer-schools':'Summer Schools','winter-schools':'Winter Schools','exchange-programs':'Exchange Programs','research':'Research & Fellowships','volunteering':'Volunteering','events-conferences':'Events & Conferences','competitions':'Competitions'}
export function organizationOpportunityLinks(input) {
  const item = cleanOrganization(input)
  if (!item) return []
  return categories[item.category].map(category => ({category,label:labels[category],url:buildOpportunityExploreUrl({query:item.name,category})}))
}
