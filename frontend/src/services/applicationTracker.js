export const APPLICATION_STAGES = Object.freeze(['Preparing','Applied','Interview','Offer','Rejected','Withdrawn'])
export function summarizeApplications(items) {
  const groups = Object.fromEntries(APPLICATION_STAGES.map(stage => [stage, items.filter(item => item.status === stage)]))
  return {groups,total:APPLICATION_STAGES.reduce((n,stage)=>n+groups[stage].length,0),inProgress:groups.Preparing.length+groups.Applied.length+groups.Interview.length,interviews:groups.Interview.length,offers:groups.Offer.length}
}
