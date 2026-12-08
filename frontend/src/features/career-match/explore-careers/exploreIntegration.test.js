import test from 'node:test';import assert from 'node:assert/strict';import {DEMO_CAREER_CATALOG as catalog} from '../compare-careers/careerCatalogModel.js';import {toggleExploreSelection,readComparisonIds,comparisonUrl} from './exploreIntegration.js';
const ids=catalog.slice(0,4).map(c=>c.id);
test('selection maximum and removal',()=>{assert.deepEqual(toggleExploreSelection(ids.slice(0,3),ids[3]).ids,ids.slice(0,3));assert.deepEqual(toggleExploreSelection(ids.slice(0,2),ids[0]).ids,[ids[1]])});
test('comparison query round trip',()=>assert.deepEqual(readComparisonIds(comparisonUrl(ids.slice(0,3)).split('?')[1]),ids.slice(0,3)));
test('invalid query rejected',()=>{assert.deepEqual(readComparisonIds('career=unknown&career='+ids[0]),[]);assert.deepEqual(readComparisonIds('career='+ids[0]+'&career='+ids[0]),[])});
