import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import DemoPanel, { RequestState } from '../components/career-demo/DemoPanel'
import useDemoResource from '../components/career-demo/useDemoResource'
import { MutationStatus } from '../components/connected/ConnectedControls'
import { pathId, useMutation } from '../components/connected/requests'
import { useLocale } from '../lib/locale'
import { BookOpen, LifeBuoy, Mail } from 'lucide-react'
import '../styles/connected-support.css'

const endpoint = '/api/support'
const statuses = {
  open: ['Open', '待处理'], in_progress: ['In progress', '处理中'],
  resolved: ['Resolved', '已解决'], closed: ['Closed', '已关闭']
}

function SupportCenter() {
  const { t } = useLocale()
  return <section className="connected-support" aria-label={t('Support Center', '支持中心')}>
    <header><LifeBuoy aria-hidden="true" /><h2>{t('Support Center', '支持中心')}</h2>
      <p>{t('Find an answer or send the team a support ticket.', '查找解答或向团队提交支持工单。')}</p>
    </header>
    <div className="connected-support-grid">
      <article><BookOpen aria-hidden="true" /><h3>{t('Frequently asked questions', '常见问题')}</h3>
        <details><summary>{t('Where are my Career Test results?', '在哪里查看职业测评结果？')}</summary>
          <p><Link to="/career-test/profile">{t('Open your Career Profile', '打开职业档案')}</Link>.</p>
        </details>
        <details><summary>{t('How can I find my saved plans?', '如何找到已保存的计划？')}</summary>
          <p><Link to="/roadmap/my-roadmaps">{t('Open My Roadmaps', '打开我的路线图')}</Link>.</p>
        </details>
      </article>
      <article><Mail aria-hidden="true" /><h3>{t('Contact the team', '联系团队')}</h3>
        <p><a href="#support-request">{t('Use the support form', '使用支持表单')}</a></p>
        <p><a href="mailto:aicareer735@gmail.com">aicareer735@gmail.com</a></p>
      </article>
    </div>
  </section>
}

function Tickets({ staffView }) {
  const { t, locale } = useLocale()
  const navigate = useNavigate()
  const staff = staffView
  const listPath = endpoint + (staff ? '/queue' : '/tickets')
  const list = useDemoResource(listPath)
  const mutation = useMutation()

  return <>
    {!staff && <SupportCenter />}
    <Link to={staff ? '/support' : '/support?staff=1'}>{staff ? t('My support tickets', '我的支持工单') : t('Staff queue', '支持人员队列')}</Link>
    {!staff && <form id="support-request" className="connected-form app-workspace-surface" onSubmit={(event) => {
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
  const resource = useDemoResource(endpoint + '/tickets/' + pathId(id), { refreshOnFocus: true })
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
      {staff && ticket.can_manage && <form className="connected-form" key={ticket.updated_at} onSubmit={(event) => {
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
      </form>}
      <h3>{t('Conversation and status history', '对话和状态记录')}</h3>
      <ol className="career-demo-results">{ticket.history.map((item, index) => <li key={item.created_at + index}>
        {t(...statuses[item.status])} · {item.actor === 'staff' ? t('Support', '支持团队') : t('Account holder', '账户持有人')} · {new Date(item.created_at).toLocaleString(locale)}
        {item.message && <p>{item.message}</p>}
      </li>)}</ol>
      {ticket.status !== 'closed' && <form className="connected-form" onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const message = String(new FormData(form).get('reply')).trim()
        if (!message) return
        void mutation.run(async (request) => {
          await request(endpoint + '/tickets/' + pathId(id) + '/replies', { method: 'POST', body: { message } })
          form.reset()
          resource.reload()
        })
      }}>
        <label>{t('Reply', '回复')}<textarea name="reply" maxLength={2000} required /></label>
        <button disabled={mutation.busy}>{t('Send reply', '发送回复')}</button>
      </form>}
      <MutationStatus mutation={mutation} />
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
