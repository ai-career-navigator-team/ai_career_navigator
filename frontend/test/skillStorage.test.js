import assert from 'node:assert/strict'
import { test } from 'node:test'
import { skillRepository } from '../src/services/skillRepository.js'
import { getSkillWorkspace } from '../src/services/skillWorkspace.js'

test('profile IDs take precedence and workspaces partition the same account', () => {
  const first = { id: 'account-1', email: 'name@example.test', workspaceId: 'first' }
  const second = { ...first, workspaceId: 'second' }
  assert.notEqual(getSkillWorkspace(first), getSkillWorkspace(second))
  assert.notEqual(getSkillWorkspace(first), getSkillWorkspace({ ...first, id: 'account-2' }))
  assert.equal(getSkillWorkspace(first), getSkillWorkspace({ ...first, email: 'updated@example.test' }))
})

test('the current profile fallback is normalized and distinct from the guest workspace', () => {
  const guest = getSkillWorkspace({})
  assert.equal(guest, getSkillWorkspace(null))
  assert.notEqual(guest, getSkillWorkspace({ username: 'guest' }))
  assert.notEqual(guest, getSkillWorkspace({ workspaceId: 'separate-guest' }))
  assert.equal(getSkillWorkspace({ email: ' ALICE@example.test ' }), getSkillWorkspace({ email: 'alice@example.test' }))
  assert.notEqual(getSkillWorkspace({ email: 'alice@example.test' }), getSkillWorkspace({ email: 'bob@example.test' }))
})

test('repository operations reject blank scopes and unavailable storage', async () => {
  await assert.rejects(skillRepository.list(''), { code: 'invalid-scope' })
  await assert.rejects(skillRepository.list(getSkillWorkspace(null)), { code: 'unavailable' })
})

test('the repository refuses invalid inputs before attempting to open storage', async () => {
  const scope = getSkillWorkspace(null)
  await assert.rejects(skillRepository.create(scope, { id: '1', name: '', category: 'other', proficiency: 'Expert' }), {
    code: 'invalid-skill',
  })
})
