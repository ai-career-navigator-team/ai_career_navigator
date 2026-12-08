import {useRef,useState} from 'react';
import {profileScope,decode,makeRecord,updateRecords,clearHistory} from './comparisonLibraryModel.js';
export {profileScope};
export function useComparisonLibrary(scope){
 const key='ai-career:comparison-library:v1:'+encodeURIComponent(scope);
 const [initial]=useState(()=>{try{return {records:scope==='guest'?[]:decode(localStorage.getItem(key)),error:''};}catch{return {records:[],error:'Stored comparisons could not be read. Existing data has been preserved.'};}});
 const [records,setRecords]=useState(initial.records); const [message,setMessage]=useState(initial.error); const current=useRef(initial.records); const latest=useRef(null);
 function write(next){if(initial.error)return false;try{if(scope!=='guest')localStorage.setItem(key,JSON.stringify({version:1,records:next}));current.current=next;setRecords(next);setMessage('Comparison library updated.');return true;}catch{setMessage('Could not save changes. Existing records preserved.');return false;}}
 function record(result){const r=makeRecord(result,crypto.randomUUID(),new Date().toISOString());if(write([r,...current.current]))latest.current={result,id:r.id};}
 function saveResult(result){const id=latest.current?.result===result?latest.current.id:null;if(id&&current.current.some(r=>r.id===id)){write(updateRecords(current.current,id,'save'));}else{const r=makeRecord(result,crypto.randomUUID(),new Date().toISOString());if(write([{...r,saved:true},...current.current]))latest.current={result,id:r.id};}}
 return {records,message,scope,record,saveResult,change:(id,action,name)=>write(updateRecords(current.current,id,action,name)),clear:()=>write(clearHistory(current.current))};
}
