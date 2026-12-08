import {compareCareers} from './careerComparisonEngine.js';
import {COMPARISON_DIMENSIONS} from './careerComparisonDataModel.js';
export function comparisonRequest(ids) {
 if(!Array.isArray(ids)||ids.length<2||ids.length>3||ids.some(id=>typeof id!=='string'||!id.trim())||new Set(ids).size!==ids.length) throw new Error('Invalid career selection');
 return {schemaVersion:1,careerIds:[...ids]};
}
export function normalizeResponse(request,response) {
 const ids=comparisonRequest(request.careerIds).careerIds;
 if(response?.schemaVersion!==1||!Array.isArray(response.catalog)||!Array.isArray(response.details)||response.catalog.length!==ids.length||response.details.length!==ids.length) throw new Error('Invalid comparison response');
 if(response.catalog.some(c=>!ids.includes(c?.id))||response.details.some(d=>!ids.includes(d?.careerId)||d.source!=='connected'||!d.dimensions||typeof d.dimensions!=='object'||Array.isArray(d.dimensions)||Object.keys(d.dimensions).some(k=>!COMPARISON_DIMENSIONS.includes(k)))) throw new Error('Invalid comparison response');
 return compareCareers(ids,{catalog:response.catalog,details:response.details});
}
export function createComparisonService(provider=null) {
 if(provider!==null&&typeof provider!=='function') throw new TypeError('Invalid provider');
 return async ids=>{const request=comparisonRequest(ids);if(!provider)return compareCareers(request.careerIds);try{return normalizeResponse(request,await provider(request));}catch{throw new Error('Comparison service unavailable or invalid response. Please retry.');}};
}
