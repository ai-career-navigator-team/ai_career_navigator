export const DIMENSION_LABELS = Object.freeze({technicalSkills:'Technical Skills',softSkills:'Soft Skills',salary:'Salary',education:'Education',certifications:'Certifications',experience:'Experience',marketDemand:'Job Market Demand',careerGrowth:'Career Growth',responsibilities:'Responsibilities',dailyActivities:'Daily Activities',advantages:'Advantages',disadvantages:'Disadvantages'});
export function getCoverage(result) {
 return result.careers.map(career => ({id:career.id,name:career.name,available:result.dimensions.filter(d=>d.cells.some(c=>c.careerId===career.id&&c.status==='available')).length,total:result.dimensions.length}));
}
export function getSalaryRows(dimension, country='all', experience='all') {
 return dimension.cells.map(cell=>({careerId:cell.careerId,rows:cell.status==='available'&&Array.isArray(cell.value)?cell.value.filter(r=>(country==='all'||r.country===country)&&(experience==='all'||r.experience===experience)):[]}));
}
