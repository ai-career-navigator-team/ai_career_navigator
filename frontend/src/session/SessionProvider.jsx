import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, api } from '../lib/api.js'
import { forgetBrowserSession, readBrowserSession, storeBrowserSession } from '../lib/storage.js'
import { useLocale } from '../lib/locale.js'
import { SessionContext } from './session.js'

function acceptIdentity(result, id) {
  if (!result?.access_token || !result.user?.id || (id && result.session_id !== id)) {
    throw new ApiError(502, 'Invalid identity response')
  }
  return result
}

export default function SessionProvider({ children }) {
  const { setLanguage } = useLocale()
  const [initialSession] = useState(readBrowserSession)
  const activeSession = useRef(initialSession)
  const revision = useRef(0)
  const [session, setSession] = useState({ status: initialSession ? 'loading' : 'anonymous', user: null })

  const showIdentity = useCallback((user) => {
    setSession({ status: 'authenticated', user })
    if (!user.is_guest && user.preferred_language) setLanguage(user.preferred_language === 'zh-CN' ? 'CH' : 'EN')
  }, [setLanguage])

  const discardSession = useCallback((accountUpdated = null) => {
    revision.current++
    forgetBrowserSession(activeSession.current)
    activeSession.current = null
    setSession({ status: 'anonymous', user: null, accountUpdated })
  }, [])

  const signOut = useCallback(async (accountUpdated) => {
    // Password/email changes and account deletion already revoke every session on the server.
    if (typeof accountUpdated === 'string') {
      discardSession(accountUpdated)
      return
    }
    const active = activeSession.current
    if (active) {
      await api('/api/auth/logout', {
        method: 'POST', token: active.token, body: { session_id: active.id }, sessionCookie: true,
      })
    }
    if (activeSession.current === active) discardSession()
  }, [discardSession])

  const renew = useCallback((active) => {
    if (active.pendingRefresh) return active.pendingRefresh
    const exchanging = !active.id
    active.pendingRefresh = api(exchanging ? '/api/auth/session' : '/api/auth/refresh', {
      method: 'POST', sessionCookie: true,
      ...(exchanging ? { token: active.token, body: { remember: active.remember } } : { body: { session_id: active.id } }),
    }).then((result) => {
      acceptIdentity(result, active.id)
      if (!result.session_id) throw new ApiError(502, 'Invalid identity response')
      if (activeSession.current !== active) throw new ApiError(401, 'Authentication required')
      active.id = result.session_id
      active.token = result.access_token
      if (exchanging) storeBrowserSession(active)
      return result
    }).finally(() => { active.pendingRefresh = null })
    return active.pendingRefresh
  }, [])

  const withAccess = useCallback(async (active, path, options) => {
    const token = active?.token
    try {
      return await api(path, { ...options, token })
    } catch (error) {
      if (error.code !== 'access_token_expired' || !active?.id || activeSession.current !== active || options.signal?.aborted) throw error
      if (active.token === token) await renew(active)
      if (activeSession.current !== active || options.signal?.aborted) throw error
      return api(path, { ...options, token: active.token })
    }
  }, [renew])

  const restoreSession = useCallback(async (signal) => {
    const active = activeSession.current
    if (!active) return
    const attempt = ++revision.current
    setSession({ status: 'loading', user: null })
    try {
      const result = !active.token || (!active.id && active.token.startsWith('v1.'))
        ? await renew(active)
        : await withAccess(active, '/api/auth/me', { signal })
      if (!result.user?.id) throw new ApiError(502, 'Invalid identity response')
      if (!signal?.aborted && revision.current === attempt) showIdentity(result.user)
    } catch (error) {
      if (signal?.aborted || revision.current !== attempt) return
      if (error.status === 401) discardSession()
      else setSession({ status: 'error', user: null, error })
    }
  }, [discardSession, renew, showIdentity, withAccess])

  useEffect(() => {
    const controller = new AbortController()
    void restoreSession(controller.signal)
    return () => controller.abort()
  }, [restoreSession])

  async function authenticate(path, { body, remember = false, upgradeGuest = false } = {}) {
    const attempt = ++revision.current
    const result = await withAccess(upgradeGuest ? activeSession.current : null, path, {
      method: 'POST', body: { ...body, remember }, sessionCookie: true,
    })
    if (attempt !== revision.current) return false
    acceptIdentity(result)
    const active = { id: result.session_id, token: result.access_token, remember: remember && !result.user.is_guest }
    activeSession.current = active
    storeBrowserSession(active)
    showIdentity(result.user)
    return result.user
  }

  const request = useCallback(async (path, options = {}) => {
    const active = activeSession.current
    try {
      return await withAccess(active, path, options)
    } catch (error) {
      if (active && activeSession.current === active && !options.signal?.aborted &&
          error.status === 401 && error.message !== 'Current password is incorrect') discardSession()
      throw error
    }
  }, [discardSession, withAccess])

  return (
    <SessionContext.Provider value={{ ...session, authenticate, request, restoreSession, signOut }}>
      {children}
    </SessionContext.Provider>
  )
}
