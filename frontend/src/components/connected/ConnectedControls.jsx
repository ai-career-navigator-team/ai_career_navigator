import { RequestState } from '../career-demo/DemoPanel'
import { useLocale } from '../../lib/locale'
import { httpsLink } from './requests'
import '../../styles/connected-pages.css'

export function MutationStatus({ mutation }) {
  const { t } = useLocale()
  return <>
    {mutation.busy && <p role="status">{t('Saving…', '正在保存…')}</p>}
    {mutation.saved && <p role="status">{t('Saved.', '已保存。')}</p>}
    <RequestState error={mutation.error} />
  </>
}

export function ExternalLink({ url, children }) {
  const href = httpsLink(url)
  return href ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> : <span>{children}</span>
}
