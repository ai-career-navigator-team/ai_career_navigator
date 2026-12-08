import { normalizeComparisonCareer } from '../compare-careers/careerComparisonDataModel.js'
export function careerDetails(career,details=null){return normalizeComparisonCareer(career,details)}
export function filterAdvanced(careers,keyword=''){return careers.filter(c=>!keyword||c.keywords.includes(keyword))}
export function relatedCareers(career,catalog){return catalog.filter(c=>c.id!==career.id&&c.category===career.category).slice(0,4)}
