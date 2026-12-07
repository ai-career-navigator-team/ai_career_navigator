export const PRIORITIES = Object.freeze({technicalSkills:'Technical skills',salary:'Salary',education:'Education',marketDemand:'Job market',careerGrowth:'Career growth',advantages:'Advantages',disadvantages:'Disadvantages'});
export function analyzeComparison(result, priority) {
 if (!Object.hasOwn(PRIORITIES,priority) || !Array.isArray(result?.careers) || result.careers.length<2 || result.careers.length>3) throw new Error('Invalid comparison');
 const dimension=result.dimensions.find(d=>d.key===priority);
 if(!dimension) throw new Error('Missing dimension');
 const evidence=result.careers.map(c=>({id:c.id,name:c.name,source:c.source,available:dimension.cells.some(x=>x.careerId===c.id&&x.status==='available')}));
 const complete=evidence.every(c=>c.available);
 return {source:'local',priority,evidence,summary:complete?'Information is available for all selected careers in this priority.':'Information is incomplete for this priority; no reliable ranking can be made.',recommendation:complete?'Review the supplied values side by side and verify their sources before deciding.':'Obtain comparable, sourced information for the missing careers before deciding.',overlap:result.dimensions.filter(d=>['technicalSkills','softSkills'].includes(d.key)&&Array.isArray(d.common)).map(d=>({key:d.key,items:[...d.common]}))};
}
export function createAnalysisService(provider=async(result,priority)=>analyzeComparison(result,priority)) {
 return {async generate(result,priority){return provider(result,priority);}};
}
