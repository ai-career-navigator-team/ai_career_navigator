import {test} from 'node:test'
import assert from 'node:assert/strict'
import {generateNetworkingMessage as generate} from './networkingMessages.js'
import {MESSAGE_TYPES} from './networkingAssistant.js'
const input={type:'introduce',sender:'Alex',recipient:'Taylor',organization:'Example',context:'I study AI.',language:'en',tone:'formal',length:'short'}
test('all message types and languages generate text',()=>{for(const type of MESSAGE_TYPES)for(const language of ['en','pt','zh']){const result=generate({...input,type:type.id,language});assert.equal(result.error,null);assert.ok(result.message.includes('Alex'));assert.ok(result.message.includes('I study AI.'))}})
test('tone and length change output',()=>{assert.notEqual(generate(input).message,generate({...input,tone:'friendly'}).message);assert.ok(generate({...input,length:'detailed'}).message.length>generate(input).message.length)})
test('invalid settings fail closed',()=>{for(const patch of [{sender:''},{language:'constructor'},{type:'unknown'},{tone:'unknown'},{context:'x'.repeat(2001)}])assert.ok(generate({...input,...patch}).error)})
test('optional recipient and organization do not invent details',()=>{const result=generate({...input,recipient:'',organization:'',context:''});assert.ok(result.message.startsWith('Hello,'));assert.ok(!result.message.includes('Example'))})
