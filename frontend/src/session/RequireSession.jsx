import { useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { apiErrorText, useLocale } from '../lib/locale.js'
import { useSession } from './session.js'

export default function RequireSession({ children, registeredOnly = false }) {
  const { user, status, error, restoreSession, signOut } = useSession()
  const { t } = useLocale()
  const { pathname, search, hash } = useLocation()
  const [logoutError, setLogoutError] = useState(null)
  const destination = { returnTo: pathname + search + hash }

  if (status === 'loading') {
    return <main className="integration-status" role="status">{t('Checking your session…', '正在验证会话…')}</main>
  }
  if (status === 'error') {
    return (
      <main className="integration-status">
        <p role="alert">{apiErrorText(error, t)}</p>
        {logoutError && <p role="alert">{apiErrorText(logoutError, t)}</p>}
        <button onClick={() => void restoreSession()}>{t('Retry', '重试')}</button>{' '}
        <button onClick={() => void signOut().catch(setLogoutError)}>{t('Return to sign in', '返回登录')}</button>
      </main>
    )
  }
  if (status !== 'authenticated') return <Navigate to="/signin" replace state={destination} />
  if (registeredOnly && user.is_guest) return <Navigate to="/signup" replace state={destination} />
  return children ?? <Outlet />
}
