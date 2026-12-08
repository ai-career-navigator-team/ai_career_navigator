import test from 'node:test';import assert from 'node:assert/strict';import {compareCareers} from './careerComparisonEngine.js';import {profileScope,makeRecord,decode,updateRecords,clearHistory} from './comparisonLibraryModel.js';
const result=compareCareers(['ai-engineer','ai-product-manager']);const record=()=>makeRecord(result,'one','2026-12-07T00:00:00Z');
test('snapshot round trip',()=>assert.deepEqual(decode(JSON.stringify({version:1,records:[record()]}))[0].result,result));
test('profile scope',()=>{assert.equal(profileScope({email:' A@B.COM '}),'email:a@b.com');assert.equal(profileScope({}),'guest');});
test('saved survives history deletion',()=>{const saved=updateRecords([record()],'one','save');assert.equal(clearHistory(saved)[0].inHistory,false);assert.equal(updateRecords(saved,'one','delete').length,1);});
test('rename and remove',()=>{assert.equal(updateRecords([record()],'one','rename','New')[0].name,'New');assert.equal(updateRecords([record()],'one','delete').length,0);});
test('corrupt storage rejected',()=>assert.throws(()=>decode('{"version":2}')));
