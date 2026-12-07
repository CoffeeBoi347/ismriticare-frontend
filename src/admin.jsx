import { useEffect, useState } from 'react'
import { api, errorText } from './api'
import { useLoad } from './hooks'
import { ESC_STATUS, SEVERITY, TRIGGERS, humanize, initials, label, severityTone, timeAgo } from './labels'
import { Empty, ErrorNote, Icon, Pill, Sidebar, Skeleton, WorkspaceHeader } from './ui'
import { SuccessMark } from './viz'

const NAV = [['overview', 'home', 'Overview'], ['verify', 'shield', 'Vaidya verification'], ['safety', 'alert', 'Safety events'], ['users', 'user', 'Users'], ['audit', 'report', 'Audit log']]
const ROLE_LABEL = { caregiver: 'Caregiver', consultant: 'Vaidya', admin: 'Admin' }
const AI_LABEL = { ok: ['green', 'Online'], unreachable: ['red', 'Unreachable'], missing: ['red', 'Not configured'], mock: ['gold', 'Mock mode'] }
const AUDIT_FILTERS = [['', 'All'], ['vaidya_application', 'Verification'], ['escalation', 'Escalations'], ['admin', 'Admin actions'], ['auth', 'Sign-ins'], ['patient', 'Patients'], ['assistant', 'Assistant']]
const plural = (n, one, many) => `${n ?? 0} ${n === 1 ? one : many}`
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—')

export default function AdminApp({ me, language, setLanguage, goHome, onSignOut, setNotifications }) {
  const [active, setActive] = useState('overview')
  const overview = useLoad(() => api.adminOverview(), me.user_id)
  const header = { profileName: me.full_name || me.email || 'Admin', profileRole: 'Admin' }

  const o = overview.data
  useEffect(() => {
    if (!o) return
    const items = []
    if (o.open_emergencies) items.push({ id: 'emergencies', title: `${o.open_emergencies} open emergency event(s)`, message: 'Check the Safety events tab', time: 'now' })
    if (o.open_unassigned_escalations) items.push({ id: 'unassigned', title: `${o.open_unassigned_escalations} safety event(s) with no Vaidya`, message: 'Nobody else was notified', time: 'now' })
    if (o.pending_vaidya_applications) items.push({ id: 'pending', title: `${o.pending_vaidya_applications} Vaidya application(s) to verify`, message: 'Vaidya verification tab', time: 'now' })
    setNotifications(items)
  }, [o, setNotifications])

  const shared = { me, header, overview, setActive }
  let body
  if (active === 'verify') body = <Verification {...shared} />
  else if (active === 'safety') body = <Safety {...shared} />
  else if (active === 'users') body = <Users {...shared} />
  else if (active === 'audit') body = <AuditLog {...shared} />
  else body = <Overview {...shared} />

  return <div className="workspace admin-workspace"><Sidebar items={NAV} active={active} setActive={setActive} language={language} setLanguage={setLanguage} goHome={goHome} onSignOut={onSignOut} /><main className="workspace-main">{body}</main></div>
}

/* ------------------------------------------------------------------ overview */
function Overview({ header, overview, setActive }) {
  const o = overview.data
  const safety = useLoad(() => api.adminSafety({ status: 'open', limit: 6 }), 'overview-safety')
  const [aiTone, aiText] = AI_LABEL[o?.ai_service] || ['red', o?.ai_service ? humanize(o.ai_service) : '—']
  const answers = o?.ai_answers_7d || {}
  const totalAnswers = Object.values(answers).reduce((a, b) => a + b, 0)
  return <>
    <WorkspaceHeader title="Admin overview" subtitle="Safety, verification and system health across iSmritiCare" {...header} />
    <ErrorNote error={overview.error} onRetry={overview.reload} />
    <div className="consultant-stats live-stats admin-stats">
      <article className={o?.open_emergencies ? 'alerting' : ''}><span>Open emergencies</span><strong>{o?.open_emergencies ?? '–'}</strong><small>{plural(o?.open_escalations, 'open safety event', 'open safety events')} in total</small></article>
      <article className={o?.open_unassigned_escalations ? 'alerting' : ''}><span>Events with no Vaidya</span><strong>{o?.open_unassigned_escalations ?? '–'}</strong><small>{o?.patients_without_vaidya === 1 ? '1 patient has' : `${o?.patients_without_vaidya ?? 0} patients have`} no Vaidya</small></article>
      <article><span>Vaidyas to verify</span><strong>{o?.pending_vaidya_applications ?? '–'}</strong><small>{o?.pending_vaidya_applications === 1 ? 'application' : 'applications'} waiting</small></article>
      <article><span>AI service</span><strong className="admin-ai"><Pill tone={aiTone}>{aiText}</Pill></strong><small>{plural(totalAnswers, 'answer', 'answers')} in 7 days</small></article>
    </div>

    <section className="panel admin-panel">
      <div className="panel-head"><div><span className="eyebrow">Needs action</span><h2>Open safety events</h2></div><button onClick={() => setActive('safety')}>All safety events</button></div>
      <ErrorNote error={safety.error} onRetry={safety.reload} />
      {safety.loading && !safety.data && <Skeleton lines={3} />}
      {safety.data && !safety.data.length && <Empty>No open safety events.</Empty>}
      <div className="admin-list">{(safety.data || []).map((e) => <EventRow key={e.escalation_id} e={e} />)}</div>
    </section>

    <div className="admin-two">
      <section className="panel admin-panel">
        <div className="panel-head"><div><span className="eyebrow">People</span><h2>Accounts</h2></div><button onClick={() => setActive('users')}>Manage users</button></div>
        <dl className="admin-kv">
          <div><dt>Caregivers</dt><dd>{o?.users_by_role?.caregiver ?? '–'}</dd></div>
          <div><dt>Verified Vaidyas</dt><dd>{o?.users_by_role?.consultant ?? '–'}</dd></div>
          <div><dt>Admins</dt><dd>{o?.users_by_role?.admin ?? '–'}</dd></div>
          <div><dt>Patients</dt><dd>{o?.patients ?? '–'}</dd></div>
        </dl>
      </section>
      <section className="panel admin-panel">
        <div className="panel-head"><div><span className="eyebrow">Last 7 days</span><h2>AI assistant answers</h2></div></div>
        <dl className="admin-kv">
          <div><dt>Verified and cited</dt><dd>{answers.verified ?? '–'}</dd></div>
          <div><dt>Declined, sent to a Vaidya</dt><dd>{answers.abstained ?? '–'}</dd></div>
          <div><dt>Red flags escalated</dt><dd>{answers.escalated ?? '–'}</dd></div>
          <div><dt>Blocked by safety rules</dt><dd>{answers.blocked ?? '–'}</dd></div>
          <div><dt>Failed (AI offline)</dt><dd className={answers.failed ? 'live-text-red' : ''}>{answers.failed ?? '–'}</dd></div>
        </dl>
      </section>
    </div>
  </>
}

function EventRow({ e, action }) {
  return <article className={`admin-row sev-${e.severity}`}>
    <div className="admin-row-main">
      <strong>{e.patient_name || 'Patient'}</strong>
      <span><Pill tone={severityTone(e.severity)}>{label(SEVERITY, e.severity)}</Pill><Pill>{label(ESC_STATUS, e.status)}</Pill>{e.unassigned && <Pill tone="red">No Vaidya assigned</Pill>}</span>
      <small>{label(TRIGGERS, e.trigger_type)} · {e.source_type === 'daily_log' ? 'daily check-in' : 'assistant question'} · {timeAgo(e.created_at)}{e.assigned_consultant_name ? ` · ${e.assigned_consultant_name}` : ''}</small>
    </div>
    {action}
  </article>
}

/* ------------------------------------------------------------------ Vaidya verification */
function Verification({ header, overview }) {
  const [status, setStatus] = useState('pending')
  const apps = useLoad(() => api.adminApplications(status), status)
  const items = apps.data || []
  const refresh = () => { apps.reload(); overview.reload() }
  return <>
    <WorkspaceHeader title="Vaidya verification" subtitle="Check each doctor against their council register before approving" {...header} />
    <div className="admin-tabs" role="tablist">{[['pending', 'Waiting'], ['approved', 'Approved'], ['rejected', 'Rejected']].map(([k, t]) =>
      <button key={k} role="tab" aria-selected={status === k} className={status === k ? 'active' : ''} onClick={() => setStatus(k)}>{t}</button>)}</div>
    <ErrorNote error={apps.error} onRetry={apps.reload} />
    {apps.loading && !apps.data && <Skeleton variant="panel" />}
    {apps.data && !items.length && (status === 'pending'
      ? <div className="panel live-center"><SuccessMark /><h2>No applications waiting</h2><p>New Vaidya sign-ups appear here.</p></div>
      : <Empty>No {status} applications.</Empty>)}
    <div className="admin-apps">{items.map((a) => <ApplicationCard key={a.application_id} a={a} onDone={refresh} />)}</div>
  </>
}

function ApplicationCard({ a, onDone }) {
  const [note, setNote] = useState('')
  const [rejecting, setRejecting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const decide = async (fn) => {
    setBusy(true); setError(null)
    try { await fn(); onDone() } catch (err) { setError(err) } finally { setBusy(false) }
  }
  return <section className="panel admin-app">
    <div className="admin-app-head">
      <div className="avatar">{initials(a.full_name || a.email || '?')}</div>
      <div><h3>{a.full_name || 'Name not given'}</h3><small>{a.email || 'email unknown'} · applied {timeAgo(a.submitted_at)}</small></div>
      <Pill tone={a.status === 'approved' ? 'green' : a.status === 'rejected' ? 'red' : 'gold'}>{a.status === 'pending' ? 'Waiting' : humanize(a.status)}</Pill>
    </div>
    <dl className="admin-kv">
      <div><dt>Qualification</dt><dd>{a.qualification}</dd></div>
      <div><dt>Registration number</dt><dd className="mono">{a.registration_number}</dd></div>
      <div><dt>Council or board</dt><dd>{a.council}</dd></div>
      <div><dt>Years in practice</dt><dd>{a.experience_years ?? 'Not given'}</dd></div>
      {a.clinic && <div><dt>Clinic</dt><dd>{a.clinic}</dd></div>}
      {a.note && <div><dt>Note from applicant</dt><dd>{a.note}</dd></div>}
      {a.review_note && <div><dt>{a.status === 'rejected' ? 'Reason given' : 'Admin note'}</dt><dd>{a.review_note}</dd></div>}
      {a.reviewed_at && <div><dt>Decided</dt><dd>{fmtDate(a.reviewed_at)}</dd></div>}
    </dl>
    {a.status === 'pending' && <>
      <p className="admin-check"><Icon name="shield" size={15} /> Find <b>{a.registration_number}</b> on the {a.council} register and check the name matches before approving.</p>
      <ErrorNote error={error} />
      {rejecting
        ? <div className="admin-decide">
          <label>Reason (the applicant sees this)<textarea value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Registration number not found on the council register" autoFocus /></label>
          <div className="live-actions">
            <button className="danger-btn" disabled={busy || note.trim().length < 3} onClick={() => decide(() => api.rejectApplication(a.application_id, note.trim()))}>Reject application</button>
            <button className="text-btn" disabled={busy} onClick={() => { setRejecting(false); setNote('') }}>Cancel</button>
          </div>
        </div>
        : <div className="admin-decide">
          <label>Note for the record (optional)<input value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Verified on MCIM register, 7 Dec" /></label>
          <div className="live-actions">
            <button className="primary-btn" disabled={busy} onClick={() => decide(() => api.approveApplication(a.application_id, note.trim()))}><Icon name="check" size={17} /> Approve as Vaidya</button>
            <button className="secondary-btn" disabled={busy} onClick={() => { setRejecting(true); setNote('') }}>Reject…</button>
          </div>
        </div>}
    </>}
  </section>
}

/* ------------------------------------------------------------------ safety events */
function Safety({ header, overview }) {
  const [status, setStatus] = useState('open')
  const [severity, setSeverity] = useState('')
  const [onlyUnassigned, setOnlyUnassigned] = useState(false)
  const key = `${status}|${severity}|${onlyUnassigned}`
  const events = useLoad(() => api.adminSafety({ status, severity, unassigned: onlyUnassigned || undefined, limit: 100 }), key)
  const unassigned = useLoad(() => api.adminUnassigned(), 'unassigned')
  const vaidyas = useLoad(() => api.consultants(), 'vaidyas')
  const refresh = () => { events.reload(); unassigned.reload(); overview.reload() }

  return <>
    <WorkspaceHeader title="Safety events" subtitle="Every red flag across all patients, most dangerous first" {...header} />
    <div className="admin-filters">
      <div className="admin-tabs" role="tablist">{[['open', 'Open'], ['all', 'All']].map(([k, t]) =>
        <button key={k} role="tab" aria-selected={status === k} className={status === k ? 'active' : ''} onClick={() => setStatus(k)}>{t}</button>)}</div>
      <select aria-label="Severity" value={severity} onChange={(e) => setSeverity(e.target.value)}><option value="">All severities</option><option value="emergency">Emergency</option><option value="urgent">Urgent</option><option value="routine">Routine</option></select>
      <label className="admin-check-inline"><input type="checkbox" checked={onlyUnassigned} onChange={(e) => setOnlyUnassigned(e.target.checked)} /> No Vaidya assigned only</label>
    </div>
    <ErrorNote error={events.error} onRetry={events.reload} />
    {events.loading && !events.data && <Skeleton variant="panel" />}
    {events.data && !events.data.length && <Empty>No matching safety events.</Empty>}
    <div className="admin-list">{(events.data || []).map((e) => <EventRow key={e.escalation_id} e={e}
      action={e.unassigned && e.status !== 'resolved' ? <AssignVaidya patientId={e.patient_id} vaidyas={vaidyas} onDone={refresh} /> : null} />)}</div>

    <section className="panel admin-panel">
      <div className="panel-head"><div><span className="eyebrow">Coverage gap</span><h2>Patients without a Vaidya</h2></div></div>
      <p className="live-meta">Red flags for these patients are recorded, but no Vaidya is notified. Assigning one hands over their open events.</p>
      <ErrorNote error={unassigned.error} onRetry={unassigned.reload} />
      {unassigned.data && !unassigned.data.length && <Empty>Every patient has a Vaidya.</Empty>}
      <div className="admin-list">{(unassigned.data || []).map((p) => <article key={p.patient_id} className={`admin-row ${p.open_escalations ? 'sev-emergency' : ''}`}>
        <div className="admin-row-main">
          <strong>{p.full_name}</strong>
          <span>{p.open_escalations ? <Pill tone="red">{p.open_escalations} open red flag(s)</Pill> : <Pill>No open events</Pill>}</span>
          <small>Family: {p.caregivers.join(', ') || '—'} · added {timeAgo(p.created_at)}</small>
        </div>
        <AssignVaidya patientId={p.patient_id} vaidyas={vaidyas} onDone={refresh} />
      </article>)}</div>
    </section>
  </>
}

function AssignVaidya({ patientId, vaidyas, onDone }) {
  const [pick, setPick] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const list = vaidyas.data || []
  const assign = async () => {
    setBusy(true); setError('')
    try { await api.assignConsultant(patientId, pick); onDone() } catch (err) { setError(errorText(err)) } finally { setBusy(false) }
  }
  return <div className="admin-assign">
    <select aria-label="Choose a Vaidya" value={pick} onChange={(e) => setPick(e.target.value)} disabled={busy}>
      <option value="">{vaidyas.loading ? 'Loading…' : list.length ? 'Assign a Vaidya…' : 'No verified Vaidyas yet'}</option>
      {list.map((v) => <option key={v.user_id} value={v.user_id}>{v.full_name || v.user_id.slice(0, 8)}</option>)}
    </select>
    <button className="secondary-btn" disabled={!pick || busy} onClick={assign}>{busy ? 'Assigning…' : 'Assign'}</button>
    {error && <small className="live-text-red">{error}</small>}
  </div>
}

/* ------------------------------------------------------------------ users */
function Users({ me, header, overview }) {
  const [role, setRole] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const users = useLoad(() => api.adminUsers({ role, search: query }), `${role}|${query}`)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState(null)
  const update = async (id, body, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return
    setBusyId(id); setError(null)
    try { await api.adminUpdateUser(id, body); users.reload(); overview.reload() } catch (err) { setError(err) } finally { setBusyId(null) }
  }
  return <>
    <WorkspaceHeader title="Users" subtitle="Roles and access. New Vaidyas should come through verification." {...header} />
    <form className="admin-filters" onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()) }}>
      <input type="search" aria-label="Search users" placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
      <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)}><option value="">All roles</option><option value="caregiver">Caregivers</option><option value="consultant">Vaidyas</option><option value="admin">Admins</option></select>
      <button className="secondary-btn" type="submit">Search</button>
    </form>
    <ErrorNote error={users.error || error} onRetry={users.error ? users.reload : undefined} />
    {users.loading && !users.data && <Skeleton variant="panel" />}
    {users.data && !users.data.length && <Empty>No users match.</Empty>}
    {!!users.data?.length && <section className="panel admin-panel admin-table-wrap"><table className="live-table admin-table">
      <thead><tr><th>Name</th><th>Role</th><th>Patients</th><th>Last sign-in</th><th>Status</th></tr></thead>
      <tbody>{users.data.map((u) => {
        const self = u.user_id === me.user_id
        return <tr key={u.user_id} className={u.is_active ? '' : 'inactive'}>
          <td><strong>{u.full_name || '—'}</strong>{self && <Pill tone="blue">You</Pill>}<small>{u.email || u.user_id.slice(0, 8)}</small></td>
          <td><select aria-label={`Role for ${u.full_name || u.email}`} value={u.role} disabled={self || busyId === u.user_id}
            onChange={(e) => update(u.user_id, { role: e.target.value }, `Change ${u.full_name || u.email} to ${ROLE_LABEL[e.target.value]}?${e.target.value === 'consultant' ? ' Prefer the verification queue for new doctors.' : ''}`)}>
            {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
          <td>{u.patients}</td>
          <td>{u.last_sign_in_at ? timeAgo(u.last_sign_in_at) : 'Never'}</td>
          <td><button className={u.is_active ? 'text-btn' : 'secondary-btn'} disabled={self || busyId === u.user_id}
            onClick={() => update(u.user_id, { is_active: !u.is_active }, u.is_active ? `Disable ${u.full_name || u.email}? They will be signed out of the API immediately.` : null)}>
            {u.is_active ? 'Disable' : 'Enable'}</button></td>
        </tr>
      })}</tbody>
    </table></section>}
  </>
}

/* ------------------------------------------------------------------ audit log */
function AuditLog({ header }) {
  const [action, setAction] = useState('')
  const events = useLoad(() => api.adminAudit({ action, limit: 150 }), action)
  return <>
    <WorkspaceHeader title="Audit log" subtitle="Append-only record of sign-ins, decisions and changes" {...header} />
    <div className="admin-tabs admin-tabs-wrap" role="tablist">{AUDIT_FILTERS.map(([k, t]) =>
      <button key={k || 'all'} role="tab" aria-selected={action === k} className={action === k ? 'active' : ''} onClick={() => setAction(k)}>{t}</button>)}</div>
    <ErrorNote error={events.error} onRetry={events.reload} />
    {events.loading && !events.data && <Skeleton variant="panel" />}
    {events.data && !events.data.length && <Empty>No events yet.</Empty>}
    {!!events.data?.length && <section className="panel admin-panel admin-table-wrap"><table className="live-table admin-table">
      <thead><tr><th>When</th><th>Who</th><th>What</th><th>Details</th></tr></thead>
      <tbody>{events.data.map((ev) => <tr key={ev.event_id} className={/escalation\.create|reject|user_update/.test(ev.action) ? 'flag' : ''}>
        <td>{fmtDate(ev.created_at)}</td>
        <td>{ev.actor_name || (ev.actor_user_id ? ev.actor_user_id.slice(0, 8) : 'System')}</td>
        <td><code>{ev.action}</code></td>
        <td className="admin-meta">{Object.entries(ev.metadata || {}).filter(([, v]) => v !== null && v !== '' && !(Array.isArray(v) && !v.length)).slice(0, 4)
          .map(([k, v]) => `${humanize(k)}: ${Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ') || '—'}</td>
      </tr>)}</tbody>
    </table></section>}
  </>
}
