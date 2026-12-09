import { useEffect, useState } from 'react'
import { Monitor } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { apiErrorText, useLocale } from '../../lib/locale.js'
import { useSession } from '../../session/session.js'

function deviceName(agent, t) {
  const browser = /(?:Edg|EdgiOS|EdgA)\//.test(agent) ? 'Edge'
    : /(?:Firefox|FxiOS)\//.test(agent) ? 'Firefox'
      : /(?:Chrome|CriOS)\//.test(agent) ? 'Chrome'
        : /Safari\//.test(agent) ? 'Safari' : null
  const platform = /iPhone|iPad/.exec(agent)?.[0]
    ?? /Android|Windows|Macintosh|Linux/.exec(agent)?.[0]
  return [browser, platform === 'Macintosh' ? 'macOS' : platform].filter(Boolean).join(' · ')
    || t('Unknown device', '未知设备')
}

export default function DeviceSessions() {
  const { request, signOut } = useSession()
  const { t, language } = useLocale()
  const navigate = useNavigate()
  const [sessions, setSessions] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const time = new Intl.DateTimeFormat(language === 'CH' ? 'zh-CN' : 'en', { dateStyle: 'medium', timeStyle: 'short' })

  useEffect(() => {
    const controller = new AbortController()
    request('/api/auth/sessions', { signal: controller.signal }).then(({ sessions: current }) => {
      if (!controller.signal.aborted) setSessions(current)
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(failure)
    })
    return () => controller.abort()
  }, [request, revision])

  async function revoke(device) {
    setBusy(true)
    setError(null)
    try {
      if (device.current) {
        await signOut()
        navigate('/signin', { replace: true })
      } else {
        await request('/api/auth/sessions/' + encodeURIComponent(device.id), { method: 'DELETE' })
        setSessions((previous) => previous.filter(({ id }) => id !== device.id))
      }
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return <section className="settings-card" aria-label={t('Device sessions', '设备会话')}>
    <div className="settings-card-header">
      <div className="settings-card-icon"><Monitor size={24} /></div>
      <h2>{t('Device sessions', '设备会话')}</h2>
    </div>
    <div className="settings-divider" />
    {error && <div>
      <p role="alert">{apiErrorText(error, t)}</p>
      <button type="button" className="settings-action-button" onClick={() => {
        setError(null)
        setRevision((previous) => previous + 1)
      }}>{t('Reload sessions', '重新加载会话')}</button>
    </div>}
    {sessions === null && !error && <p role="status">{t('Loading sessions…', '正在加载会话…')}</p>}
    {sessions?.length === 0 && <p>{t('No active device sessions.', '没有活动设备会话。')}</p>}
    {sessions?.map((device) => <div className="settings-option" key={device.id}>
      <div className="settings-option-content">
        <h3>{deviceName(device.device, t)}</h3>
        {device.current && <p>{t('This device', '当前设备')}</p>}
        <p>{t('Last renewed', '上次续期')} · {time.format(new Date(device.last_seen_at))}</p>
      </div>
      <button type="button" className="settings-action-button" disabled={busy} onClick={() => void revoke(device)}>
        {device.current ? t('Sign out here', '退出当前设备') : t('Sign out device', '退出这台设备')}
      </button>
    </div>)}
  </section>
}
