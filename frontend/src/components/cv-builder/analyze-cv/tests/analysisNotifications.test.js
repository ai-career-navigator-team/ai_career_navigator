import assert from 'node:assert/strict'
import test from 'node:test'
import { createCVNotification, createAnalysisNotification, getAnalysisNotificationAction } from '../../cvNotificationEvents.js'
import { getCVNotificationTarget, resolveCVNotificationTarget, unavailableNotificationMessage } from '../../cvNotificationNavigation.js'
import { notificationRepository } from '../../../../services/notificationRepository.js'
import { isCVWorkspaceActive, workspaceRevocationPrefix } from '../../../../services/cvWorkspace.js'
import { createMockResult } from '../development/mockAnalysisResults.js'
import { createMemoryOperation } from '../development/actionDemo.js'
import { createAnalysisRepository } from '../actions/analysisRepository.js'
import { notifyAnalysisCompleted, saveAnalysisAndNotify } from '../actions/analysisNotifications.js'

const workspace = 'notification-test-workspace'
const workspaceKey = 'ai-career.cv-workspace'
const completed = 'cv.analysis.completed'
const saved = 'cv.analysis.saved'
function result(id = 'attempt-private', status = 'completed') {
  return {
    ...createMockResult(id, status), provenance: 'live',
    context: { document: { source: 'upload', name: 'private-filename.pdf', format: 'pdf' },
      settings: { careerLevel: 'student' }, selection: { file: new Blob(['private bytes']) } }
  }
}

function setup(t) {
  const old = globalThis.window
  t.after(() => { globalThis.window = old })
  function storage() {
    const values = new Map()
    return {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: key => values.delete(key)
    }
  }
  globalThis.window = { sessionStorage: storage(), localStorage: storage() }
  window.sessionStorage.setItem(workspaceKey, workspace)
}

test('typed events use fixed copy, canonical IDs and privacy-safe destinations', t => {
  setup(t)
  for (const [type, kind, label] of [[completed, 'analysis-result', 'View Results'], [saved, 'saved-analysis', 'View Analysis']]) {
    const event = createAnalysisNotification(type, 'resource-01')
    assert.deepEqual(getCVNotificationTarget(event), { kind, id: 'resource-01' })
    assert.equal(getAnalysisNotificationAction(type), label)
    assert.equal(event.eventId, type + ':resource-01')
    notificationRepository.publish(workspace, { ...event, snapshot: 'private', target: { ...event.target, fileName: 'private' } })
    assert.throws(() => notificationRepository.publish(workspace, { ...event, description: 'private' }))
    assert.throws(() => notificationRepository.publish(workspace, { ...event, target: { kind: 'cv', id: 'cv-01' } }))
    assert.throws(() => notificationRepository.publish(workspace, { ...event, eventId: 'different' }))
  }
  assert.equal(createAnalysisNotification(completed, '../private/file.pdf'), null)
  assert.doesNotMatch(JSON.stringify(notificationRepository.list(workspace)), /snapshot|fileName|private/)
  assert.equal(unavailableNotificationMessage({kind: 'saved-analysis'}), 'This analysis is no longer available.')
})

test('completion is authoritative, current, authorized, and dismissed events survive retries', t => {
  setup(t)
  let current = true
  const scope = { workspaceId: workspace, authorize: isCVWorkspaceActive, isCurrent: () => current,
    publish: event => notificationRepository.publish(workspace, event) }
  const report = result()
  const invalid = [
    { ...report, provenance: 'demo' }, result('partial', 'partial'), { ...report, status: 'cancelled' },
    { ...report, status: 'failed' }, { ...report, rubricVersion: 100 },
    { ...report, overall: { ...report.overall, authoritative: false } },
    { ...report, recommendations: { status: 'incomplete', records: [] } },
    { ...report, context: { ...report.context, syntheticApplication: {} } }
  ]
  for (const payload of invalid) notifyAnalysisCompleted(payload, scope)
  current = false
  notifyAnalysisCompleted(report, scope)
  assert.equal(notificationRepository.list(workspace).notifications.length, 0)
  current = true
  notifyAnalysisCompleted(report, scope)
  notifyAnalysisCompleted(report, scope)
  const [row] = notificationRepository.list(workspace).notifications
  assert.equal(notificationRepository.list(workspace).notifications.length, 1)
  assert.doesNotMatch(JSON.stringify(row), /private-filename|private bytes|summary|score/)
  notificationRepository.remove(workspace, row.id)
  notifyAnalysisCompleted(report, scope)
  assert.equal(notificationRepository.list(workspace).notifications.length, 0)
  window.sessionStorage.setItem(workspaceKey, 'isolated-other')
  notifyAnalysisCompleted(result('foreign-attempt'), scope)
  assert.equal(notificationRepository.list('isolated-other').notifications.length, 0)
  window.sessionStorage.setItem(workspaceKey, workspace)
  window.localStorage.setItem(workspaceRevocationPrefix + workspace, '1')
  notifyAnalysisCompleted(result('revoked-attempt'), scope)
  assert.throws(() => notificationRepository.list(workspace))
})

test('only a newly committed authoritative save emits, including concurrent retries and feed failures', async t => {
  setup(t)
  const repository = createAnalysisRepository(createMemoryOperation(), isCVWorkspaceActive)
  const events = []
  let current = true
  const scope = { workspaceId: workspace, authorize: isCVWorkspaceActive, isCurrent: () => current,
    publish: event => { events.push(event); notificationRepository.publish(workspace, event) } }
  const report = result()
  await assert.rejects(saveAnalysisAndNotify({ saveAnalysisWithOutcome: async () => { throw new Error('Abort') } }, report, scope))
  assert.equal(events.length, 0)
  const [first, retry] = await Promise.all([saveAnalysisAndNotify(repository, report, scope), saveAnalysisAndNotify(repository, report, scope)])
  assert.equal(first.id, retry.id)
  assert.deepEqual(events, [createAnalysisNotification(saved, first.id)])
  assert.equal((await repository.getAnalysis(workspace, first.id)).id, first.id)
  await saveAnalysisAndNotify(repository, result('partial', 'partial'), scope)
  current = false
  await saveAnalysisAndNotify(repository, result('stale'), scope)
  assert.equal(events.length, 1)
  current = true
  const recovered = await saveAnalysisAndNotify(repository, result('feed-error'), { ...scope,
    publish: () => { throw new Error('Browser storage unavailable') } })
  assert.ok(await repository.getAnalysis(workspace, recovered.id))
  await saveAnalysisAndNotify(repository, result('async-feed-error'), { ...scope, publish: () => Promise.reject(new Error('offline')) })
})

test('navigation resolves only owned live results and never saves or resurrects an inactive result', async t => {
  setup(t)
  const report = result()
  const current = { kind: 'analysis-result', id: report.operationId }
  const stored = { kind: 'saved-analysis', id: 'saved-01' }
  const row = { id: stored.id, identity: report.operationId, workspaceId: workspace, report }
  const options = { authorize: isCVWorkspaceActive, getCurrent: () => report, getAnalysis: async () => row }
  assert.equal(await resolveCVNotificationTarget(current, workspace, options), report)
  assert.equal(await resolveCVNotificationTarget(stored, workspace, options), row)
  assert.equal(await resolveCVNotificationTarget(current, workspace, { ...options, getCurrent: undefined }), null)
  assert.equal(await resolveCVNotificationTarget({ ...current, id: 'wrong' }, workspace, options), null)
  assert.equal(await resolveCVNotificationTarget(stored, workspace, { ...options, getAnalysis: async () => null }), null)
  assert.equal(await resolveCVNotificationTarget(stored, workspace, { ...options, getAnalysis: async () => ({ ...row, workspaceId: 'other' }) }), null)
  assert.equal(await resolveCVNotificationTarget(stored, workspace, { ...options, getAnalysis: async () => {
    window.localStorage.setItem(workspaceRevocationPrefix + workspace, '1')
    return row
  } }), null)
})

test('existing six CV events keep their destinations and deletion stays informational', () => {
  for (const type of ['cv.created', 'cv.updated', 'cv.draftSaved', 'cv.duplicated', 'cv.renamed', 'cv.deleted']) {
    const event = createCVNotification(type, type === 'cv.deleted' ? null : 'cv-01')
    assert.equal(event.type, type)
    assert.deepEqual(getCVNotificationTarget(event), type === 'cv.deleted' ? null : { kind: 'cv', id: 'cv-01' })
    assert.equal(getAnalysisNotificationAction(type), undefined)
  }
})
