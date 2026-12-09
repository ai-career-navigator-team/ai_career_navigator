import assert from 'node:assert/strict'
import test from 'node:test'
import { ApiError, createApiClient } from '../src/lib/api.js'
import { careerText, searchCareers } from '../src/lib/careers.js'
import { forgetBrowserSession, readBrowserSession, storeBrowserSession } from '../src/lib/storage.js'
import { apiErrorText } from '../src/lib/locale.js'
import { profileFromAccount, profilePatch } from '../src/lib/profile.js'
import { sessionReturnTo } from '../src/session/returnTo.js'

test('authentication can return to local deep links without allowing external destinations', () => {
  assert.equal(sessionReturnTo('/roadmap/generator/career-path'), '/roadmap/generator/career-path')
  assert.equal(sessionReturnTo('/career-match/compare-careers?career=1#comparison'), '/career-match/compare-careers?career=1#comparison')
  for (const unsafe of [undefined, 'https://example.com', '//example.com', '/\\example.com', '/\n/example.com']) {
    assert.equal(sessionReturnTo(unsafe), '/dashboard')
  }
})

test('client sends JSON and bearer credentials only when requested', async () => {
  const request = createApiClient({
    baseUrl: 'https://example.com/backend/',
    fetchImpl: async (url, options) => {
      assert.equal(url, 'https://example.com/backend/api/auth/register')
      assert.equal(options.method, 'POST')
      assert.deepEqual(options.headers, {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: 'Bearer guest-token'
      })
      assert.deepEqual(JSON.parse(options.body), {
        display_name: 'Candidate', email: 'candidate@example.com', password: 'long password'
      })
      return Response.json({ access_token: 'account-token' }, { status: 201 })
    }
  })
  const result = await request('/api/auth/register', {
    method: 'POST', token: 'guest-token',
    body: { display_name: 'Candidate', email: 'candidate@example.com', password: 'long password' }
  })
  assert.equal(result.access_token, 'account-token')
})

test('public requests omit credentials and support empty responses', async () => {
  const request = createApiClient({
    fetchImpl: async (_, { method, headers, body, credentials }) => {
      assert.equal(method, 'GET')
      assert.equal(credentials, 'omit')
      assert.deepEqual(headers, { Accept: 'application/json' })
      assert.equal(body, undefined)
      return new Response(null, { status: 204 })
    }
  })
  assert.equal(await request('/api/careers'), null)
})

test('session cookie requests opt in to credentials and preserve the access expiry code', async () => {
  const request = createApiClient({ fetchImpl: async (_, options) => {
    assert.equal(options.credentials, 'include')
    assert.equal(options.headers['X-Career-Session'], '1')
    return Response.json({ error: 'Expired bearer token', code: 'access_token_expired' }, { status: 401 })
  } })
  await assert.rejects(request('/api/auth/refresh', { method: 'POST', sessionCookie: true }),
    { status: 401, code: 'access_token_expired' })
})

test('client keeps HTTP status on JSON and non-JSON errors', async () => {
  const denied = createApiClient({ fetchImpl: async () => Response.json({ error: 'Denied' }, { status: 401 }) })
  await assert.rejects(denied('/api/auth/me'), { name: 'ApiError', status: 401, message: 'Denied' })
  const unreachable = createApiClient({ fetchImpl: async () => new Response('<html/>', { status: 503 }) })
  await assert.rejects(unreachable('/api/auth/me'), { name: 'ApiError', status: 503 })
  const malformed = createApiClient({ fetchImpl: async () => new Response('<html/>') })
  await assert.rejects(malformed('/api/auth/me'), { name: 'ApiError', status: 502 })
})

test('client distinguishes network failure from cancellation', async () => {
  const offline = createApiClient({ fetchImpl: async () => { throw new TypeError('Failed to fetch') } })
  await assert.rejects(offline('/api/careers'), { name: 'ApiError', status: 0 })
  const controller = new AbortController()
  controller.abort()
  const canceled = createApiClient({ fetchImpl: async (_, { signal }) => { signal.throwIfAborted() } })
  await assert.rejects(canceled('/api/careers', { signal: controller.signal }), { name: 'AbortError' })
})

test('client preserves effective account quota details from the skills API', async () => {
  for (const reserved of [0, 1]) {
    const quota = { daily_limit: 20, reserved_actions: reserved }
    const request = createApiClient({ fetchImpl: async () => Response.json({
      error: 'Skill AI quota exhausted', account_ai_quota: quota
    }, { status: 429 }) })
    await assert.rejects(request('/api/skills/1/development'), (error) => {
      assert.equal(error.status, 429)
      assert.deepEqual(error.accountAiQuota, quota)
      return true
    })
  }
})

test('remember me persists only the device identifier and can migrate old browser storage', () => {
  const storage = () => {
    const data = new Map()
    return {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
      removeItem: (key) => data.delete(key)
    }
  }
  globalThis.window = { localStorage: storage(), sessionStorage: storage() }
  try {
    window.localStorage.setItem('career-navigator-token', 'v1.legacy')
    assert.deepEqual(readBrowserSession(), { id: null, token: 'v1.legacy', remember: true })
    storeBrowserSession({ id: 'persistent', token: 'secret-token', remember: true })
    assert.equal(window.localStorage.getItem('career-navigator-token'), null)
    assert.deepEqual(readBrowserSession(), { id: 'persistent', token: null, remember: true })
    globalThis.window.sessionStorage = storage()
    assert.equal(readBrowserSession().id, 'persistent')
    storeBrowserSession({ id: 'tab-only', token: 'secret-token', remember: false })
    assert.deepEqual(readBrowserSession(), { id: 'tab-only', token: null, remember: false })
    assert.equal(window.localStorage.getItem('career-navigator-session'), null)
    forgetBrowserSession({ id: 'persistent' })
    assert.equal(readBrowserSession().id, 'tab-only')
    forgetBrowserSession({ id: 'tab-only' })
    assert.equal(readBrowserSession(), null)
  } finally {
    delete globalThis.window
  }
})

test('public career search loads localized content and retains English fallbacks', () => {
  const careers = [
    { id: 1, slug: 'data-analyst', title: 'Data Analyst', summary: 'Study data.',
      market_pulse: { career_field: 'Technology & AI', translations: { 'zh-CN': { title: '数据分析师' } } } },
    { id: 2, slug: 'illustrator', title: 'Illustrator', summary: 'Draw images.', cluster: 'Design' }
  ]
  assert.deepEqual(careerText(careers[0], 'zh-CN'), {
    title: '数据分析师', summary: 'Study data.', field: 'Technology & AI'
  })
  assert.deepEqual(searchCareers(careers, '数据', 'zh-CN').map(({ id }) => id), [1])
  assert.deepEqual(searchCareers(careers, 'DRAW', 'en').map(({ id }) => id), [2])
  assert.deepEqual(searchCareers(careers, '   ', 'en'), [])
})

test('problem messages distinguish invalid credentials from session expiry', () => {
  const chinese = (_, zh) => zh
  assert.equal(apiErrorText(new ApiError(401, 'Unauthorized'), chinese, 'login'), '邮箱或密码不正确。')
  assert.equal(apiErrorText(new ApiError(401, 'Unauthorized'), chinese), '会话已过期，请重新登录。')
})

test('all editable profile fields use the API names and reload from the account response', () => {
  const edits = {
    firstName: 'Ada', lastName: 'Cheng', username: 'ada.cheng', dateOfBirth: '1999-05-02',
    country: 'CN', city: '北京', currentStatus: 'University Student',
    careerGoal: '学习产品设计', aboutMe: '喜欢无障碍设计。'
  }
  const wire = {
    first_name: 'Ada', last_name: 'Cheng', username: 'ada.cheng', date_of_birth: '1999-05-02',
    country: 'CN', city: '北京', current_status: 'University Student',
    career_goals: '学习产品设计', about_me: '喜欢无障碍设计。'
  }
  assert.deepEqual(profilePatch(edits, {}), wire)
  assert.deepEqual(profileFromAccount({ ...wire, email: 'user@example.test', email_verified_at: '2026-11-25' }), {
    ...edits, email: 'user@example.test', emailVerified: true
  })
  assert.deepEqual(profilePatch({ city: '', aboutMe: ' ' }, edits), { city: null, about_me: null })
})

test('structured names retain the other name when upgrading a legacy display name', () => {
  const legacy = profileFromAccount({ display_name: 'Ada Cheng Wu' })
  assert.deepEqual(profilePatch({ firstName: 'June' }, legacy), { first_name: 'June', last_name: 'Cheng Wu' })
  const mononym = profileFromAccount({ display_name: 'Old Name', first_name: 'Ari', last_name: null })
  assert.equal(mononym.lastName, '')
})

test('private profile photos send raw bytes and decode authenticated binary responses', async () => {
  const photo = new Blob(['test bytes'], { type: 'image/png' })
  const request = createApiClient({
    fetchImpl: async (url, options) => {
      assert.match(url, /\/api\/profile\/photo$/)
      assert.equal(options.headers.Authorization, 'Bearer photo-user')
      if (options.method === 'PUT') {
        assert.equal(options.headers['Content-Type'], 'image/png')
        assert.equal(options.body, photo)
        return Response.json({ profile_photo_url: '/api/profile/photo' })
      }
      assert.equal(options.headers.Accept, 'image/jpeg')
      return new Response(new Blob(['encoded'], { type: 'image/jpeg' }))
    }
  })
  await request('/api/profile/photo', { method: 'PUT', rawBody: photo, token: 'photo-user' })
  const restored = await request('/api/profile/photo', { responseType: 'blob', token: 'photo-user' })
  assert.equal(await restored.text(), 'encoded')
})

test('Assistant uses the conversation revision and sends only selected context', async () => {
  const { sendAssistantMessage, turnMessages } = await import('../src/services/assistantService.js')
  const request = async (path, options) => {
    assert.equal(path, '/api/career-assistant/conversations/conversation-id/messages')
    assert.equal(options.method, 'POST')
    assert.deepEqual(options.body, { revision: 2, message: '如何准备面试？', context: ['skills'] })
    return { revision: 3, turn: { turn_number: 3, user_message: '如何准备面试？',
      assistant_message: '先准备一个真实例子。', source: 'fallback', reason: 'not_configured' } }
  }
  const result = await sendAssistantMessage(request, { id: 'conversation-id', revision: 2 }, '如何准备面试？', ['skills'])
  const [question, reply] = turnMessages('conversation-id', result.turn)
  assert.equal(result.revision, 3)
  assert.equal(question.id, 'conversation-id:3:user')
  assert.equal(reply.id, 'conversation-id:3:assistant')
  assert.equal(reply.source, 'fallback')
})

test('Assistant history resolves the first turn when upstream omits its preview', async () => {
  const { listConversations, conversationTitle } = await import('../src/services/assistantService.js')
  const calls = []
  const page = await listConversations(async (path) => {
    calls.push(path)
    if (path.endsWith('?offset=0')) return {
      conversations: [{ id: 'with-preview', revision: 1, preview: 'Already here' },
        { id: 'without-preview', revision: 35 }, { id: 'empty', revision: 0 }],
      next_offset: 3
    }
    return { turns: [{ user_message: '探索\n数据分析' }] }
  }, 0)
  assert.deepEqual(calls, [
    '/api/career-assistant/conversations?offset=0',
    '/api/career-assistant/conversations/without-preview?before=2&limit=1'
  ])
  const t = (_, zh) => zh
  assert.deepEqual(page.conversations.map((item) => conversationTitle(item, 'zh-CN', t)),
    ['Already here', '探索 数据分析', '未命名对话'])
  assert.equal(page.next_offset, 3)
})

test('Assistant sends resume context only with an explicitly selected and consented resume', async () => {
  const { sendAssistantMessage, supportsResumeContext } = await import('../src/services/assistantService.js')
  const conversation = { id: 'conversation-id', revision: 0 }
  const request = async (_, options) => options.body
  for (const selection of [undefined, { id: 'saved-resume', consent: false }, { id: '', consent: true }]) {
    const body = await sendAssistantMessage(request, conversation, 'Help me plan', [], undefined, selection)
    assert.equal(Object.hasOwn(body, 'resume_context'), false)
  }
  const body = await sendAssistantMessage(request, conversation, 'Help me plan', [], undefined,
    { id: 'saved-resume', consent: true })
  assert.deepEqual(body.resume_context, { resume_id: 'saved-resume', consent: true })
  assert.equal(await supportsResumeContext(async () => ({ components: { schemas: { AssistantMessage: { properties: {} } } } })), false)
  assert.equal(await supportsResumeContext(async () => ({
    components: { schemas: { AssistantMessage: { properties: { resume_context: {} } } } }
  })), true)
})

test('Assistant titles and bookmarks use the persisted conversation and turn contracts', async () => {
  const { conversationTitle, listBookmarkedResponses, setResponseBookmark, updateConversation } =
    await import('../src/services/assistantService.js')
  const id = 'conversation-id'
  const prefix = '/api/career-assistant'
  const requests = []
  const request = async (path, options) => {
    requests.push([path, options.method, options.body])
    if (path === prefix + '/bookmarks?offset=20') return {
      bookmarks: [{ conversation_id: id, turn_number: 3, assistant_message: '下一步', bookmarked_at: '2026-11-28' }],
      next_offset: 40
    }
    return { title: '我的规划', revision: 3 }
  }
  const result = await updateConversation(request, id, { title: '我的规划', pinned: true })
  assert.equal(conversationTitle({ ...result, preview: 'Old preview' }, 'zh-CN'), '我的规划')
  const page = await listBookmarkedResponses(request, 20)
  assert.equal(page.nextOffset, 40)
  assert.equal(page.responses[0].savedAt, '2026-11-28')
  await setResponseBookmark(request, page.responses[0], false)
  assert.deepEqual(requests, [
    [prefix + '/conversations/' + id, 'PATCH', { title: '我的规划', pinned: true }],
    [prefix + '/bookmarks?offset=20', undefined, undefined],
    [prefix + '/conversations/' + id + '/messages/3/bookmark', 'PUT', { bookmarked: false }]
  ])
})
