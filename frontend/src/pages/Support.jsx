import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import DemoPanel, { RequestState } from '../components/career-demo/DemoPanel'
import useDemoResource from '../components/career-demo/useDemoResource'
import { MutationStatus } from '../components/connected/ConnectedControls'
import { pathId, useMutation } from '../components/connected/requests'
import { useLocale } from '../lib/locale'

const endpoint = '/api/support'
const statuses = {
  open: ['Open', '待处理'], in_progress: ['In progress', '处理中'],
  resolved: ['Resolved', '已解决'], closed: ['Closed', '已关闭']
}

function Tickets({ staffView }) {
  const { t, locale } = useLocale()
  const navigate = useNavigate()
  const staff = staffView
  const listPath = endpoint + (staff ? '/queue' : '/tickets')
  const list = useDemoResource(listPath)
  const mutation = useMutation()

  return <>
    <Link to={staff ? '/support' : '/support?staff=1'}>{staff ? t('My support tickets', '我的支持工单') : t('Staff queue', '支持人员队列')}</Link>
    {!staff && <form className="connected-form app-workspace-surface" onSubmit={(event) => {
      event.preventDefault()
      const fields = new FormData(event.currentTarget)
      void mutation.run(async (request) => {
        const { ticket } = await request(endpoint + '/tickets', { method: 'POST', body: {
          subject: fields.get('subject').trim(), message: fields.get('message').trim(), language: locale
        } })
        navigate('/support/' + ticket.id)
      })
    }}>
      <h2>{t('Send a support request', '发送支持请求')}</h2>
      <label>{t('Subject', '主题')}<input name="subject" required maxLength={160} /></label>
      <label>{t('Message', '消息')}<textarea name="message" required maxLength={4000} /></label>
      <button disabled={mutation.busy}>{t('Submit ticket', '提交工单')}</button>
    </form>}
    <MutationStatus mutation={mutation} />
    <h2>{staff ? t('Staff queue', '支持人员队列') : t('My support tickets', '我的支持工单')}</h2>
    {list.error?.status === 403 ? <p role="alert">{t('This queue is available only to authorized support staff.', '此队列仅供授权支持人员使用。')}</p>
      : <RequestState {...list} retry={list.reload} />}
    {list.data?.tickets.length === 0 && <p>{t('No support tickets yet.', '暂无支持工单。')}</p>}
    <ul className="career-demo-results">{list.data?.tickets.map((ticket) => <li key={ticket.id}><Link to={'/support/' + pathId(ticket.id) + (staff ? '?staff=1' : '')}>{ticket.subject}</Link>
      {' · '}{t(...statuses[ticket.status])}</li>)}</ul>
    {list.data?.next_offset != null && <button disabled={mutation.busy} onClick={() => mutation.run(async (request) => {
      const next = await request(listPath + '?offset=' + list.data.next_offset)
      list.setData({ ...next, tickets: [...list.data.tickets, ...next.tickets] })
    })}>{t('Load more', '加载更多')}</button>}
  </>
}

function Ticket({ id, staffView }) {
  const { t, locale } = useLocale()
  const resource = useDemoResource(endpoint + '/tickets/' + pathId(id))
  const ticket = resource.data?.ticket
  const { state } = useLocation()
  const staff = staffView || state?.staff === true
  const mutation = useMutation()
  return <>
    <Link to={staff ? '/support?staff=1' : '/support'}>{t('Back to support', '返回支持')}</Link>
    <RequestState {...resource} retry={resource.reload} />
    {ticket && <article className="app-workspace-surface">
      <h2>{ticket.subject}</h2>
      <p>{t(...statuses[ticket.status])}</p>
      <p>{ticket.message}</p>
      {staff && <form className="connected-form" key={ticket.updated_at} onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const fields = new FormData(form)
        const message = fields.get('message').trim()
        void mutation.run(async (request) => {
          await request(endpoint + '/tickets/' + pathId(id) + '/status', { method: 'PATCH',
            body: { status: fields.get('status'), ...(message && { message }) } })
          form.reset()
          resource.reload()
        })
      }}>
        <label>{t('Status', '状态')}<select name="status" defaultValue={ticket.status}>
          {Object.entries(statuses).map(([key, labels]) => <option value={key} key={key}>{t(...labels)}</option>)}
        </select></label>
        <label>{t('Status note (optional)', '状态备注（选填）')}<textarea name="message" maxLength={2000} /></label>
        <button disabled={mutation.busy}>{t('Update ticket', '更新工单')}</button>
        <MutationStatus mutation={mutation} />
      </form>}
      <h3>{t('Status history', '状态记录')}</h3>
      <ol className="career-demo-results">{ticket.history.map((item, index) => <li key={item.created_at + index}>
        {t(...statuses[item.status])} · {new Date(item.created_at).toLocaleString(locale)}
        {item.message && <p>{item.message}</p>}
      </li>)}</ol>
    </article>}
  </>
}

export default function Support() {
  const { t } = useLocale()
  const { id } = useParams()
  const [params] = useSearchParams()
  const staff = params.get('staff') === '1'
  return <DemoPanel title={t('Support', '帮助')}>
    {id ? <Ticket key={id} id={id} staffView={staff} /> : <Tickets key={staff ? 'staff' : 'account'} staffView={staff} />}
  </DemoPanel>
}
