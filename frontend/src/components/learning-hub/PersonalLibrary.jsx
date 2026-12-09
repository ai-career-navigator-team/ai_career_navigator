import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLocale } from '../../lib/locale'
import { useSession } from '../../session/session'
import { RequestState } from '../career-demo/DemoPanel'
import useDemoResource from '../career-demo/useDemoResource'
import { ExternalLink, MutationStatus } from '../connected/ConnectedControls'
import { httpsLink, pathId, useMutation } from '../connected/requests'

function LibraryRecords({ kind, notebooks = [], resources = [], quick = false, onChange }) {
  const { t } = useLocale()
  const [editing, setEditing] = useState(null)
  const [filter, setFilter] = useState('')
  const base = '/api/learning/' + kind
  const url = filter ? base + '?notebook_id=' + pathId(filter) : base
  const records = useDemoResource(url, { refreshOnFocus: true })
  const mutation = useMutation()
  const paging = useMutation()
  const notes = kind === 'notes'
  const certificates = kind === 'certificates'
  const title = notes ? t('Notes', '笔记') : certificates ? t('Certificates', '证书') : t('Notebooks', '笔记本')
  const entries = records.data?.[kind]
  const resetKey = editing?.id ?? 'new'

  function save(event) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    const body = Object.fromEntries([...values].map(([name, value]) => [name, value.trim() || null]))
    if (body.credential_url && !httpsLink(body.credential_url)) {
      form.elements.namedItem('credential_url').setCustomValidity(t('Enter a valid HTTPS link.', '请输入有效的 HTTPS 链接。'))
      form.reportValidity()
      return
    }
    if (!body.title || (notes && !body.content) || (certificates && !body.issuer)) return
    void mutation.run(async (request) => {
      await request(editing ? base + '/' + pathId(editing.id) : base, { method: editing ? 'PATCH' : 'POST', body })
      form.reset()
      setEditing(null)
      records.reload()
      onChange?.()
    })
  }

  return <section className="learning-surface learning-personal" aria-label={title}>
    {!certificates && <h2>{title}</h2>}
    {certificates && <p>{t('Certificates are self-reported and are not verified by AI Career Navigator.', '证书由你自行记录，AI 职业导航不验证证书。')}</p>}
    {notes && !quick && <label>{t('Filter by notebook', '按笔记本筛选')} <select value={filter} disabled={mutation.busy || paging.busy} onChange={(event) => {
      setEditing(null)
      setFilter(event.target.value)
    }}>
      <option value="">{t('All notes', '全部笔记')}</option>
      <option value="unfiled">{t('Unfiled', '未归档')}</option>
      {notebooks.map(({ id, title: name }) => <option key={id} value={id}>{name}</option>)}
    </select></label>}
    <form className="connected-form" key={resetKey} onSubmit={save}>
      <label>{t('Title', '标题')}<input name="title" required maxLength={120} defaultValue={editing?.title ?? ''} /></label>
      {notes && <>
        <label>{t('Note content', '笔记内容')}<textarea name="content" required maxLength={12000} defaultValue={editing?.content ?? ''} /></label>
        <label>{t('Notebook', '笔记本')}<select name="notebook_id" defaultValue={editing?.notebook_id ?? (filter === 'unfiled' ? '' : filter)}>
          <option value="">{t('Unfiled', '未归档')}</option>
          {editing?.notebook_id && !notebooks.some(({ id }) => id === editing.notebook_id) &&
            <option value={editing.notebook_id}>{t('Current notebook', '当前笔记本')}</option>}
          {notebooks.map(({ id, title: name }) => <option key={id} value={id}>{name}</option>)}
        </select></label>
      </>}
      {certificates && <>
        <label>{t('Issuer', '颁发机构')}<input name="issuer" required maxLength={160} defaultValue={editing?.issuer ?? ''} /></label>
        <label>{t('Date earned', '获得日期')}<input name="earned_on" type="date" defaultValue={editing?.earned_on ?? ''} /></label>
        <label>{t('Credential link', '证书链接')}<input name="credential_url" type="url" defaultValue={editing?.credential_url ?? ''}
          onInput={(event) => event.currentTarget.setCustomValidity('')} /></label>
      </>}
      {(notes || certificates) && <label>{t('Related learning resource', '相关学习资源')}<select name="resource_id" defaultValue={editing?.resource_id ?? ''}>
        <option value="">{t('None', '无')}</option>
        {editing?.resource_id && !resources.some(({ id }) => id === editing.resource_id) &&
          <option value={editing.resource_id}>{editing.resource_id}</option>}
        {resources.map(({ id, title: name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>}
      <button disabled={mutation.busy || paging.busy}>{editing ? t('Save changes', '保存更改') : notes
        ? t('Create note', '创建笔记') : certificates ? t('Record certificate', '记录证书') : t('Create notebook', '创建笔记本')}</button>
      {editing && <button type="button" disabled={mutation.busy} onClick={() => setEditing(null)}>{t('Cancel edit', '取消编辑')}</button>}
    </form>
    <MutationStatus mutation={mutation} />
    <RequestState {...records} retry={records.reload} />
    <RequestState error={paging.error} />
    {entries?.length === 0 && <p>{t('No records yet.', '暂无记录。')}</p>}
    <ul className="learning-record-grid">{entries?.map((item) => <li className="learning-surface learning-record" key={item.id}>
      <h3>{item.title}</h3>
      {item.content && <p className="learning-note-content">{item.content}</p>}
      {item.issuer && <p>{[item.issuer, item.earned_on].filter(Boolean).join(' · ')}</p>}
      {item.credential_url && <ExternalLink url={item.credential_url}>{t('Open credential', '打开证书')}</ExternalLink>}
      <div className="connected-tools">
        <button disabled={mutation.busy} onClick={() => setEditing(item)}>{t('Edit', '编辑')}</button>
        <button disabled={mutation.busy || paging.busy} onClick={() => {
          const message = kind === 'notebooks'
            ? t('Delete this notebook? Its notes will move to Unfiled.', '删除此笔记本？其中的笔记将移至未归档。')
            : t('Delete this record?', '删除此记录？')
          if (!window.confirm(message)) return
          void mutation.run(async (request) => {
            await request(base + '/' + pathId(item.id), { method: 'DELETE' })
            if (editing?.id === item.id) setEditing(null)
            records.reload()
            onChange?.()
          })
        }}>{t('Delete', '删除')}</button>
      </div>
    </li>)}</ul>
    {records.data?.next_offset != null && <button disabled={paging.busy || mutation.busy} onClick={() => paging.run(async (request) => {
      const next = await request(url + (filter ? '&' : '?') + 'offset=' + records.data.next_offset)
      records.setData({ ...next, [kind]: [...entries, ...next[kind]] })
    })}>{t('Load more', '加载更多')}</button>}
  </section>
}

export default function PersonalLibrary({ view }) {
  const { user } = useSession()
  const { t, locale } = useLocale()
  const notebooks = useDemoResource(!user.is_guest && view !== 'certificates' ? '/api/learning/notebooks' : null)
  const resources = useDemoResource(!user.is_guest ? '/api/learning/resources?language=' + locale : null)
  const paging = useMutation()
  const [revision, setRevision] = useState(0)
  if (user.is_guest) return <Link to="/signup">{t('Create an account to save learning records.', '创建账户以保存学习记录。')}</Link>
  if (view === 'certificates') return <LibraryRecords kind="certificates" resources={resources.data?.resources} />
  return <div className="learning-personal-grid">
    {view === 'notebooks' && <LibraryRecords kind="notebooks" onChange={() => {
      notebooks.reload()
      setRevision((value) => value + 1)
    }} />}
    <RequestState {...notebooks} retry={notebooks.reload} />
    <RequestState {...resources} retry={resources.reload} />
    <RequestState error={paging.error} />
    {notebooks.data?.next_offset != null && <button disabled={paging.busy} onClick={() => paging.run(async (request) => {
      const next = await request('/api/learning/notebooks?offset=' + notebooks.data.next_offset)
      notebooks.setData({ ...next, notebooks: [...notebooks.data.notebooks, ...next.notebooks] })
    })}>{t('Load more notebook choices', '加载更多笔记本选项')}</button>}
    <LibraryRecords key={revision} kind="notes" notebooks={notebooks.data?.notebooks} resources={resources.data?.resources} quick={view === 'notes'} />
  </div>
}
