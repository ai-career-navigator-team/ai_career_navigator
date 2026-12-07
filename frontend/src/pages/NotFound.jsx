import { Link } from 'react-router-dom'
import { useLocale } from '../lib/locale'
import './NotFound.css'

export default function NotFound() {
  const { t } = useLocale()
  return (
    <main className="ai-not-found">
      <p className="ai-not-found-code">404</p>
      <h1>{t('Page not found', '页面未找到')}</h1>
      <nav aria-label={t('Navigation', '导航')}>
        <Link to="/">{t('Back to Home', '返回首页')}</Link>
        <Link to="/dashboard">{t('Go to Dashboard', '前往仪表板')}</Link>
      </nav>
    </main>
  )
}
