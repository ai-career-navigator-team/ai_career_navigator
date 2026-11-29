import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validAnswer } from '../src/components/career-test/assessment/answerValidation.js'

const options = ['a', 'b', 'c'].map((id) => ({ id }))
const select = (...optionIds) => ({ kind: 'options', optionIds })
const write = (text) => ({ kind: 'text', text })

test('single choices accept one known option, including binary-with-unsure and scale choices', () => {
  for (const kind of ['single', 'yes_no_unsure', 'scale']) {
    assert.equal(validAnswer(select('b'), { kind, options }), true)
    assert.equal(validAnswer(select('d'), { kind, options }), false)
    assert.equal(validAnswer(select('a', 'b'), { kind, options }), false)
    assert.equal(validAnswer(select(), { kind, options }), false)
  }
})

test('multiple selections respect bounds, membership and unique choices', () => {
  const question = { kind: 'multiple', options, min: 2, max: 2 }
  assert.equal(validAnswer(select('c', 'a'), question), true)
  for (const answer of [select('a'), select('a', 'b', 'c'), select('a', 'a'), select('a', 'd')]) {
    assert.equal(validAnswer(answer, question), false)
  }
})

test('open and custom text accept bilingual content and reject invalid input', () => {
  const question = { kind: 'open', textLimit: 10 }
  assert.equal(validAnswer(select('a'), question), false)
  assert.equal(validAnswer(write('  我的回答  '), question), true)
  assert.equal(validAnswer(write('My answer'), { kind: 'single', options, allowCustom: true }), true)
  assert.equal(validAnswer(write('My answer'), { kind: 'single', options }), false)
  for (const text of [' ', 'a'.repeat(11), 'a\0b', '\uD800']) {
    assert.equal(validAnswer(write(text), question), false)
  }
})

test('API contract preserves legacy and v2 answer shapes', async () => {
  const { questionView, toAnswerFields } = await import('../src/components/career-test/assessment/assessmentContract.js')
  for (const [type, kind] of [[undefined, 'single'], ['scenario', 'single'], ['yes_no_unsure', 'yes_no_unsure'], ['preference_scale', 'scale']]) {
    const question = questionView({ type, options }, 'zh-CN')
    assert.equal(question.kind, kind)
    assert.deepEqual(toAnswerFields(question, select('a')), { option_id: 'a' })
  }
  const multi = questionView({ type: 'multiple_choice', max_selections: 3, options }, 'en')
  assert.equal(multi.max, 3)
  assert.deepEqual(toAnswerFields(multi, select('c', 'a')), { option_ids: ['c', 'a'] })
  const open = questionView({ type: 'open_ended', options: [], allows_custom_answer: true }, 'zh-CN')
  assert.equal(open.kind, 'open')
  assert.deepEqual(toAnswerFields(open, write('我的回答')), { custom_answer: '我的回答' })
})
