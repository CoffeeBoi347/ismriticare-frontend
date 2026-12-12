import { useEffect, useState } from 'react'
import { api, errorText } from './api'
import { useLoad } from './hooks'
import { ESC_STATUS, SEVERITY, TRIGGERS, humanize, initials, label, proTitle, severityTone, timeAgo } from './labels'
import { Empty, ErrorNote, Icon, Pill, Sidebar, Skeleton, WorkspaceHeader } from './ui'
import { SuccessMark } from './viz'
import { GuidedTour } from './tour'
import { useGuidedTour } from './tourState'
import { AdminCounselling } from './counselling'
import { EmergencyDesk } from './emergency'

const T = (hi, en, hindi) => (hi ? hindi : en)
const navItems = (hi) => [
  ['overview', 'home', T(hi, 'Overview', 'सारांश')],
  ['desk', 'siren', T(hi, 'Emergency desk', 'आपात डेस्क')],
  ['verify', 'shield', T(hi, 'Verification', 'सत्यापन')],
  ['counselling', 'chat', T(hi, 'Counselling', 'काउंसलिंग')],
  ['safety', 'alert', T(hi, 'Safety events', 'सुरक्षा घटनाएँ')],
  ['users', 'user', T(hi, 'Users', 'उपयोगकर्ता')],
  ['audit', 'report', T(hi, 'Audit log', 'ऑडिट लॉग')],
]
const ROLE_LABEL = { caregiver: ['Caregiver', 'देखभालकर्ता'], consultant: ['Vaidya', 'वैद्य'], admin: ['Admin', 'एडमिन'], counsellor: ['Counsellor', 'काउंसलर'] }
const roleName = (role, hi) => T(hi, ROLE_LABEL[role]?.[0] || role, ROLE_LABEL[role]?.[1] || role)
const AI_LABEL = { ok: ['green', 'Online', 'चालू'], unreachable: ['red', 'Unreachable', 'पहुँच से बाहर'], missing: ['red', 'Not configured', 'सेट नहीं'], mock: ['gold', 'Mock mode', 'मॉक मोड'] }
const AUDIT_FILTERS = [['', 'All', 'सभी'], ['vaidya_application', 'Verification', 'सत्यापन'], ['escalation', 'Escalations', 'एस्केलेशन'], ['admin', 'Admin actions', 'एडमिन कार्य'], ['auth', 'Sign-ins', 'साइन-इन'], ['patient', 'Patients', 'मरीज़'], ['assistant', 'Assistant', 'सहायक']]
const APP_STATUS = { pending: ['Waiting', 'प्रतीक्षा में'], approved: ['Approved', 'स्वीकृत'], rejected: ['Rejected', 'अस्वीकृत'] }
const fmtDate = (iso, hi) => (iso ? new Date(iso).toLocaleString(hi ? 'hi-IN' : undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—')
const plural = (n, one, many) => `${n ?? 0} ${n === 1 ? one : many}`

export default function AdminApp({ me, language, setLanguage, goHome, onSignOut, setNotifications }) {
  const hi = language === 'hi'
  const [active, setActive] = useState('overview')
  const [tourOpen, setTourOpen] = useGuidedTour(me)
  const overview = useLoad(() => api.adminOverview(), me.user_id)
  const [sos, setSos] = useState([])
  useEffect(() => {
    let alive = true
    const poll = () => api.emergencies('open').then((d) => { if (alive) setSos(Array.isArray(d) ? d : []) }, () => {})
    poll()
    const t = setInterval(poll, 10000)
    return () => { alive = false; clearInterval(t) }
  }, [])
  const header = { profileName: me.full_name || me.email || 'Admin', profileRole: T(hi, 'Admin', 'एडमिन'), onTour: () => setTourOpen(true) }

  const o = overview.data
  useEffect(() => {
    if (!o) return
    const items = sos.map((i) => ({ id: `sos-${i.incident_id}`, title: `${i.code} · ${i.severity === 'red' ? 'RED' : 'AMBER'} · ${i.patient_name || ''}`, message: T(hi, `${i.reason_label}. Open the Emergency desk.`, `${i.reason_label_hi}. आपात डेस्क खोलें।`), time: timeAgo(i.created_at, hi) }))
    if (o.open_emergencies) items.push({ id: 'emergencies', title: T(hi, `${o.open_emergencies} open emergency event(s)`, `${o.open_emergencies} खुली आपात घटनाएँ`), message: T(hi, 'Check the Safety events tab', 'सुरक्षा घटनाएँ टैब देखें'), time: T(hi, 'now', 'अभी') })
    if (o.open_unassigned_escalations) items.push({ id: 'unassigned', title: T(hi, `${o.open_unassigned_escalations} safety event(s) with no Vaidya`, `${o.open_unassigned_escalations} घटनाएँ बिना वैद्य के`), message: T(hi, 'Nobody else was notified', 'किसी और को सूचना नहीं गई'), time: T(hi, 'now', 'अभी') })
    if (o.pending_vaidya_applications) items.push({ id: 'pending', title: T(hi, `${o.pending_vaidya_applications} Vaidya application(s) to verify`, `${o.pending_vaidya_applications} वैद्य आवेदन जाँचने हैं`), message: T(hi, 'Vaidya verification tab', 'वैद्य सत्यापन टैब'), time: T(hi, 'now', 'अभी') })
    setNotifications(items)
  }, [o, sos, hi, setNotifications])

  const shared = { me, hi, header, overview, setActive }
  let body
  if (active === 'desk') body = <EmergencyDesk {...shared} />
  else if (active === 'verify') body = <Verification {...shared} />
  else if (active === 'safety') body = <Safety {...shared} />
  else if (active === 'counselling') body = <AdminCounselling {...shared} />
  else if (active === 'users') body = <Users {...shared} />
  else if (active === 'audit') body = <AuditLog {...shared} />
  else body = <Overview {...shared} />

  return <div className="workspace admin-workspace"><Sidebar items={navItems(hi)} active={active} setActive={setActive} language={language} setLanguage={setLanguage} goHome={goHome} onSignOut={onSignOut} /><main className="workspace-main">{sos.length > 0 && active !== 'desk' && <button className="em-desk-alert" onClick={() => setActive('desk')}><Icon name="siren" size={18} /><strong>{T(hi, `${sos.length} open emergency${sos.length > 1 ? ' incidents' : ''}`, `${sos.length} खुली आपात स्थिति`)}</strong><span>{sos.map((i) => `${i.code} · ${i.patient_name}`).join('  ·  ')}</span><b>{T(hi, 'Open desk', 'डेस्क खोलें')}</b></button>}{body}</main>{tourOpen && <GuidedTour role="admin" active={active} setActive={setActive} language={language} onClose={() => setTourOpen(false)} />}</div>
}

/* ------------------------------------------------------------------ overview */
function Overview({ hi, header, overview, setActive }) {
  const o = overview.data
  const safety = useLoad(() => api.adminSafety({ status: 'open', limit: 6 }), 'overview-safety')
  const ai = AI_LABEL[o?.ai_service]
  const aiTone = ai ? ai[0] : 'red'
  const aiText = ai ? T(hi, ai[1], ai[2]) : (o?.ai_service ? humanize(o.ai_service) : '—')
  const answers = o?.ai_answers_7d || {}
  const totalAnswers = Object.values(answers).reduce((a, b) => a + b, 0)
  const noVaidya = o?.patients_without_vaidya ?? 0
  const waiting = o?.pending_vaidya_applications
  return <>
    <WorkspaceHeader title={T(hi, 'Admin overview', 'एडमिन सारांश')} subtitle={T(hi, 'Safety, verification and system health across iSmritiCare', 'पूरे iSmritiCare की सुरक्षा, सत्यापन और सिस्टम की स्थिति')} {...header} />
    <ErrorNote error={overview.error} onRetry={overview.reload} />
    <div className="consultant-stats live-stats admin-stats" data-tour="admin-overview">
      <article className={o?.open_emergencies ? 'alerting' : ''}><span>{T(hi, 'Open emergencies', 'खुली आपात स्थितियाँ')}</span><strong>{o?.open_emergencies ?? '–'}</strong><small>{T(hi, `${plural(o?.open_escalations, 'open safety event', 'open safety events')} in total`, `कुल ${o?.open_escalations ?? 0} खुली सुरक्षा घटनाएँ`)}</small></article>
      <article className={o?.open_unassigned_escalations ? 'alerting' : ''}><span>{T(hi, 'Events with no Vaidya', 'बिना वैद्य की घटनाएँ')}</span><strong>{o?.open_unassigned_escalations ?? '–'}</strong><small>{T(hi, noVaidya === 1 ? '1 patient has no Vaidya' : `${noVaidya} patients have no Vaidya`, `${noVaidya} मरीज़ों का कोई वैद्य नहीं`)}</small></article>
      <article><span>{T(hi, 'Vaidyas to verify', 'जाँच के लिए वैद्य')}</span><strong>{waiting ?? '–'}</strong><small>{T(hi, `${waiting === 1 ? 'application' : 'applications'} waiting`, 'आवेदन प्रतीक्षा में')}</small></article>
      <article><span>{T(hi, 'AI service', 'AI सेवा')}</span><strong className="admin-ai"><Pill tone={aiTone}>{aiText}</Pill></strong><small>{T(hi, `${plural(totalAnswers, 'answer', 'answers')} in 7 days`, `7 दिनों में ${totalAnswers} उत्तर`)}</small></article>
    </div>

    <section className="panel admin-panel">
      <div className="panel-head"><div><span className="eyebrow">{T(hi, 'Needs action', 'कार्रवाई ज़रूरी')}</span><h2>{T(hi, 'Open safety events', 'खुली सुरक्षा घटनाएँ')}</h2></div><button onClick={() => setActive('safety')}>{T(hi, 'All safety events', 'सभी सुरक्षा घटनाएँ')}</button></div>
      <ErrorNote error={safety.error} onRetry={safety.reload} />
      {safety.loading && !safety.data && <Skeleton lines={3} />}
      {safety.data && !safety.data.length && <Empty>{T(hi, 'No open safety events.', 'कोई खुली सुरक्षा घटना नहीं।')}</Empty>}
      <div className="admin-list">{(safety.data || []).map((e) => <EventRow key={e.escalation_id} e={e} hi={hi} />)}</div>
    </section>

    <div className="admin-two">
      <section className="panel admin-panel">
        <div className="panel-head"><div><span className="eyebrow">{T(hi, 'People', 'लोग')}</span><h2>{T(hi, 'Accounts', 'खाते')}</h2></div><button onClick={() => setActive('users')}>{T(hi, 'Manage users', 'उपयोगकर्ता प्रबंधित करें')}</button></div>
        <dl className="admin-kv">
          <div><dt>{T(hi, 'Caregivers', 'देखभालकर्ता')}</dt><dd>{o?.users_by_role?.caregiver ?? '–'}</dd></div>
          <div><dt>{T(hi, 'Verified Vaidyas', 'सत्यापित वैद्य')}</dt><dd>{o?.users_by_role?.consultant ?? '–'}</dd></div>
          <div><dt>{T(hi, 'Admins', 'एडमिन')}</dt><dd>{o?.users_by_role?.admin ?? '–'}</dd></div>
          <div><dt>{T(hi, 'Patients', 'मरीज़')}</dt><dd>{o?.patients ?? '–'}</dd></div>
        </dl>
      </section>
      <section className="panel admin-panel">
        <div className="panel-head"><div><span className="eyebrow">{T(hi, 'Last 7 days', 'पिछले 7 दिन')}</span><h2>{T(hi, 'AI assistant answers', 'AI सहायक के उत्तर')}</h2></div></div>
        <dl className="admin-kv">
          <div><dt>{T(hi, 'Verified and cited', 'जाँचे गए, स्रोत सहित')}</dt><dd>{answers.verified ?? '–'}</dd></div>
          <div><dt>{T(hi, 'Declined, sent to a Vaidya', 'मना किया, वैद्य को भेजा')}</dt><dd>{answers.abstained ?? '–'}</dd></div>
          <div><dt>{T(hi, 'Red flags escalated', 'खतरे के संकेत आगे भेजे')}</dt><dd>{answers.escalated ?? '–'}</dd></div>
          <div><dt>{T(hi, 'Blocked by safety rules', 'सुरक्षा नियमों से रोके गए')}</dt><dd>{answers.blocked ?? '–'}</dd></div>
          <div><dt>{T(hi, 'Failed (AI offline)', 'विफल (AI बंद)')}</dt><dd className={answers.failed ? 'live-text-red' : ''}>{answers.failed ?? '–'}</dd></div>
        </dl>
      </section>
    </div>
  </>
}

function EventRow({ e, hi, action }) {
  const source = e.source_type === 'daily_log' ? T(hi, 'daily check-in', 'दैनिक जाँच') : T(hi, 'assistant question', 'सहायक से प्रश्न')
  return <article className={`admin-row sev-${e.severity}`}>
    <div className="admin-row-main">
      <strong>{e.patient_name || T(hi, 'Patient', 'मरीज़')}</strong>
      <span><Pill tone={severityTone(e.severity)}>{label(SEVERITY, e.severity, hi)}</Pill><Pill>{label(ESC_STATUS, e.status, hi)}</Pill>{e.unassigned && <Pill tone="red">{T(hi, 'No Vaidya assigned', 'कोई वैद्य नहीं')}</Pill>}</span>
      <small>{label(TRIGGERS, e.trigger_type, hi)} · {source} · {timeAgo(e.created_at, hi)}{e.assigned_consultant_name ? ` · ${e.assigned_consultant_name}` : ''}</small>
    </div>
    {action}
  </article>
}

/* ------------------------------------------------------------------ Vaidya verification */
function Verification({ hi, header, overview }) {
  const [status, setStatus] = useState('pending')
  const apps = useLoad(() => api.adminApplications(status), status)
  const items = apps.data || []
  const refresh = () => { apps.reload(); overview.reload() }
  return <>
    <WorkspaceHeader title={T(hi, 'Verification', 'सत्यापन')} subtitle={T(hi, 'Check each Vaidya (NCISM / state board) and psychologist or psychiatrist (RCI or medical council) against their register before approving', 'स्वीकृति से पहले हर वैद्य (NCISM / राज्य बोर्ड) और काउंसलर (RCI) को उनके रजिस्टर में जाँचें')} {...header} />
    <div className="admin-tabs" role="tablist" data-tour="admin-verification">{Object.entries(APP_STATUS).map(([k, [en, hin]]) =>
      <button key={k} role="tab" aria-selected={status === k} className={status === k ? 'active' : ''} onClick={() => setStatus(k)}>{T(hi, en, hin)}</button>)}</div>
    <ErrorNote error={apps.error} onRetry={apps.reload} />
    {apps.loading && !apps.data && <Skeleton variant="panel" />}
    {apps.data && !items.length && (status === 'pending'
      ? <div className="panel live-center"><SuccessMark /><h2>{T(hi, 'No applications waiting', 'कोई आवेदन प्रतीक्षा में नहीं')}</h2><p>{T(hi, 'New Vaidya sign-ups appear here.', 'नए वैद्य साइन-अप यहाँ दिखेंगे।')}</p></div>
      : <Empty>{T(hi, `No ${status} applications.`, `कोई ${APP_STATUS[status][1]} आवेदन नहीं।`)}</Empty>)}
    <div className="admin-apps">{items.map((a) => <ApplicationCard key={a.application_id} a={a} hi={hi} onDone={refresh} />)}</div>
  </>
}

function ApplicationCard({ a, hi, onDone }) {
  const [note, setNote] = useState('')
  const [rejecting, setRejecting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const decide = async (fn) => {
    setBusy(true); setError(null)
    try { await fn(); onDone() } catch (err) { setError(err) } finally { setBusy(false) }
  }
  const [statusEn, statusHi] = APP_STATUS[a.status] || [humanize(a.status), a.status]
  return <section className="panel admin-app">
    <div className="admin-app-head">
      <div className="avatar">{initials(a.full_name || a.email || '?')}</div>
      <div><h3>{a.full_name || T(hi, 'Name not given', 'नाम नहीं दिया')}</h3><small>{a.email || T(hi, 'email unknown', 'ईमेल अज्ञात')} · {T(hi, 'applied', 'आवेदन')} {timeAgo(a.submitted_at, hi)}</small></div>
      <Pill tone={a.applies_as === 'counsellor' ? 'blue' : 'green'}>{a.applies_as === 'counsellor' ? proTitle(a.qualification, hi) : T(hi, 'Vaidya', 'वैद्य')}</Pill>
      <Pill tone={a.status === 'approved' ? 'green' : a.status === 'rejected' ? 'red' : 'gold'}>{T(hi, statusEn, statusHi)}</Pill>
    </div>
    <dl className="admin-kv">
      <div><dt>{T(hi, 'Qualification', 'योग्यता')}</dt><dd>{a.qualification}</dd></div>
      <div><dt>{T(hi, 'Registration number', 'पंजीकरण संख्या')}</dt><dd className="mono">{a.registration_number}</dd></div>
      <div><dt>{T(hi, 'Council or board', 'परिषद या बोर्ड')}</dt><dd>{a.council}</dd></div>
      <div><dt>{T(hi, 'Years in practice', 'अभ्यास के वर्ष')}</dt><dd>{a.experience_years ?? T(hi, 'Not given', 'नहीं दिया')}</dd></div>
      {a.clinic && <div><dt>{T(hi, 'Clinic', 'क्लिनिक')}</dt><dd>{a.clinic}</dd></div>}
      {a.note && <div><dt>{T(hi, 'Note from applicant', 'आवेदक की टिप्पणी')}</dt><dd>{a.note}</dd></div>}
      {a.review_note && <div><dt>{a.status === 'rejected' ? T(hi, 'Reason given', 'दिया गया कारण') : T(hi, 'Admin note', 'एडमिन टिप्पणी')}</dt><dd>{a.review_note}</dd></div>}
      {a.reviewed_at && <div><dt>{T(hi, 'Decided', 'निर्णय')}</dt><dd>{fmtDate(a.reviewed_at, hi)}</dd></div>}
    </dl>
    {a.status === 'pending' && <>
      <p className="admin-check"><Icon name="shield" size={15} /> {hi
        ? <>स्वीकृति से पहले <b>{a.registration_number}</b> को {a.council} के रजिस्टर में खोजें और नाम मिलाएँ।</>
        : <>Find <b>{a.registration_number}</b> on the {a.council} register and check the name matches before approving.</>}</p>
      <ErrorNote error={error} />
      {rejecting
        ? <div className="admin-decide">
          <label>{T(hi, 'Reason (the applicant sees this)', 'कारण (आवेदक इसे देखेगा)')}<textarea value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder={T(hi, 'e.g. Registration number not found on the council register', 'जैसे: पंजीकरण संख्या परिषद के रजिस्टर में नहीं मिली')} autoFocus /></label>
          <div className="live-actions">
            <button className="danger-btn" disabled={busy || note.trim().length < 3} onClick={() => decide(() => api.rejectApplication(a.application_id, note.trim()))}>{T(hi, 'Reject application', 'आवेदन अस्वीकार करें')}</button>
            <button className="text-btn" disabled={busy} onClick={() => { setRejecting(false); setNote('') }}>{T(hi, 'Cancel', 'रद्द करें')}</button>
          </div>
        </div>
        : <div className="admin-decide">
          <label>{T(hi, 'Note for the record (optional)', 'रिकॉर्ड के लिए टिप्पणी (वैकल्पिक)')}<input value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder={T(hi, 'e.g. Verified on MCIM register, 7 Dec', 'जैसे: MCIM रजिस्टर में जाँचा, 7 दिसंबर')} /></label>
          <div className="live-actions">
            <button className="primary-btn" disabled={busy} onClick={() => decide(() => api.approveApplication(a.application_id, note.trim()))}><Icon name="check" size={17} /> {a.applies_as === 'counsellor' ? T(hi, `Approve as ${proTitle(a.qualification).toLowerCase()}`, `${proTitle(a.qualification, true)} के रूप में स्वीकृत करें`) : T(hi, 'Approve as Vaidya', 'वैद्य के रूप में स्वीकृत करें')}</button>
            <button className="secondary-btn" disabled={busy} onClick={() => { setRejecting(true); setNote('') }}>{T(hi, 'Reject…', 'अस्वीकार…')}</button>
          </div>
        </div>}
    </>}
  </section>
}

/* ------------------------------------------------------------------ safety events */
function Safety({ hi, header, overview }) {
  const [status, setStatus] = useState('open')
  const [severity, setSeverity] = useState('')
  const [onlyUnassigned, setOnlyUnassigned] = useState(false)
  const key = `${status}|${severity}|${onlyUnassigned}`
  const events = useLoad(() => api.adminSafety({ status, severity, unassigned: onlyUnassigned || undefined, limit: 100 }), key)
  const unassigned = useLoad(() => api.adminUnassigned(), 'unassigned')
  const vaidyas = useLoad(() => api.consultants(), 'vaidyas')
  const refresh = () => { events.reload(); unassigned.reload(); overview.reload() }

  return <>
    <WorkspaceHeader title={T(hi, 'Safety events', 'सुरक्षा घटनाएँ')} subtitle={T(hi, 'Every red flag across all patients, most dangerous first', 'सभी मरीज़ों के खतरे के संकेत, सबसे गंभीर पहले')} {...header} />
    <div className="admin-filters" data-tour="admin-safety">
      <div className="admin-tabs" role="tablist">{[['open', 'Open', 'खुली'], ['all', 'All', 'सभी']].map(([k, en, hin]) =>
        <button key={k} role="tab" aria-selected={status === k} className={status === k ? 'active' : ''} onClick={() => setStatus(k)}>{T(hi, en, hin)}</button>)}</div>
      <select aria-label={T(hi, 'Severity', 'गंभीरता')} value={severity} onChange={(e) => setSeverity(e.target.value)}>
        <option value="">{T(hi, 'All severities', 'सभी स्तर')}</option>
        <option value="emergency">{label(SEVERITY, 'emergency', hi)}</option>
        <option value="urgent">{label(SEVERITY, 'urgent', hi)}</option>
        <option value="routine">{label(SEVERITY, 'routine', hi)}</option>
      </select>
      <label className="admin-check-inline"><input type="checkbox" checked={onlyUnassigned} onChange={(e) => setOnlyUnassigned(e.target.checked)} /> {T(hi, 'No Vaidya assigned only', 'केवल बिना वैद्य वाली')}</label>
    </div>
    <ErrorNote error={events.error} onRetry={events.reload} />
    {events.loading && !events.data && <Skeleton variant="panel" />}
    {events.data && !events.data.length && <Empty>{T(hi, 'No matching safety events.', 'कोई मिलती-जुलती सुरक्षा घटना नहीं।')}</Empty>}
    <div className="admin-list">{(events.data || []).map((e) => <EventRow key={e.escalation_id} e={e} hi={hi}
      action={e.unassigned && e.status !== 'resolved' ? <AssignVaidya patientId={e.patient_id} vaidyas={vaidyas} hi={hi} onDone={refresh} /> : null} />)}</div>

    <section className="panel admin-panel" data-tour="admin-safety-summary">
      <div className="panel-head"><div><span className="eyebrow">{T(hi, 'Coverage gap', 'देखभाल में कमी')}</span><h2>{T(hi, 'Patients without a Vaidya', 'बिना वैद्य वाले मरीज़')}</h2></div></div>
      <p className="live-meta">{T(hi, 'Red flags for these patients are recorded, but no Vaidya is notified. Assigning one hands over their open events.', 'इन मरीज़ों के खतरे के संकेत दर्ज होते हैं, पर किसी वैद्य को सूचना नहीं जाती। वैद्य जोड़ने पर खुली घटनाएँ उन्हें सौंप दी जाती हैं।')}</p>
      <ErrorNote error={unassigned.error} onRetry={unassigned.reload} />
      {unassigned.data && !unassigned.data.length && <Empty>{T(hi, 'Every patient has a Vaidya.', 'हर मरीज़ का वैद्य है।')}</Empty>}
      <div className="admin-list">{(unassigned.data || []).map((p) => <article key={p.patient_id} className={`admin-row ${p.open_escalations ? 'sev-emergency' : ''}`}>
        <div className="admin-row-main">
          <strong>{p.full_name}</strong>
          <span>{p.open_escalations ? <Pill tone="red">{T(hi, `${p.open_escalations} open red flag(s)`, `${p.open_escalations} खुले खतरे के संकेत`)}</Pill> : <Pill>{T(hi, 'No open events', 'कोई खुली घटना नहीं')}</Pill>}</span>
          <small>{T(hi, 'Family', 'परिवार')}: {p.caregivers.join(', ') || '—'} · {T(hi, 'added', 'जोड़ा गया')} {timeAgo(p.created_at, hi)}</small>
        </div>
        <AssignVaidya patientId={p.patient_id} vaidyas={vaidyas} hi={hi} onDone={refresh} />
      </article>)}</div>
    </section>
  </>
}

function AssignVaidya({ patientId, vaidyas, hi, onDone }) {
  const [pick, setPick] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const list = vaidyas.data || []
  const assign = async () => {
    setBusy(true); setError('')
    try { await api.assignConsultant(patientId, pick); onDone() } catch (err) { setError(errorText(err)) } finally { setBusy(false) }
  }
  return <div className="admin-assign">
    <select aria-label={T(hi, 'Choose a Vaidya', 'वैद्य चुनें')} value={pick} onChange={(e) => setPick(e.target.value)} disabled={busy}>
      <option value="">{vaidyas.loading ? T(hi, 'Loading…', 'लोड हो रहा है…') : list.length ? T(hi, 'Assign a Vaidya…', 'वैद्य चुनें…') : T(hi, 'No verified Vaidyas yet', 'अभी कोई सत्यापित वैद्य नहीं')}</option>
      {list.map((v) => <option key={v.user_id} value={v.user_id}>{v.full_name || v.user_id.slice(0, 8)}</option>)}
    </select>
    <button className="secondary-btn" disabled={!pick || busy} onClick={assign}>{busy ? T(hi, 'Assigning…', 'जोड़ रहे हैं…') : T(hi, 'Assign', 'जोड़ें')}</button>
    {error && <small className="live-text-red">{error}</small>}
  </div>
}

/* ------------------------------------------------------------------ users */
function Users({ me, hi, header, overview }) {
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
  const nameOf = (u) => u.full_name || u.email
  return <>
    <WorkspaceHeader title={T(hi, 'Users', 'उपयोगकर्ता')} subtitle={T(hi, 'Roles and access. New Vaidyas should come through verification.', 'भूमिकाएँ और पहुँच। नए वैद्य सत्यापन से ही आने चाहिए।')} {...header} />
    <form className="admin-filters" data-tour="admin-users" onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()) }}>
      <input type="search" aria-label={T(hi, 'Search users', 'उपयोगकर्ता खोजें')} placeholder={T(hi, 'Search name or email', 'नाम या ईमेल खोजें')} value={search} onChange={(e) => setSearch(e.target.value)} />
      <select aria-label={T(hi, 'Role', 'भूमिका')} value={role} onChange={(e) => setRole(e.target.value)}>
        <option value="">{T(hi, 'All roles', 'सभी भूमिकाएँ')}</option>
        <option value="caregiver">{T(hi, 'Caregivers', 'देखभालकर्ता')}</option>
        <option value="consultant">{T(hi, 'Vaidyas', 'वैद्य')}</option>
        <option value="admin">{T(hi, 'Admins', 'एडमिन')}</option>
      </select>
      <button className="secondary-btn" type="submit">{T(hi, 'Search', 'खोजें')}</button>
    </form>
    <ErrorNote error={users.error || error} onRetry={users.error ? users.reload : undefined} />
    {users.loading && !users.data && <Skeleton variant="panel" />}
    {users.data && !users.data.length && <Empty>{T(hi, 'No users match.', 'कोई उपयोगकर्ता नहीं मिला।')}</Empty>}
    {!!users.data?.length && <section className="panel admin-panel admin-table-wrap" data-tour="admin-users"><table className="live-table admin-table">
      <thead><tr><th>{T(hi, 'Name', 'नाम')}</th><th>{T(hi, 'Role', 'भूमिका')}</th><th>{T(hi, 'Patients', 'मरीज़')}</th><th>{T(hi, 'Last sign-in', 'पिछला साइन-इन')}</th><th>{T(hi, 'Status', 'स्थिति')}</th></tr></thead>
      <tbody>{users.data.map((u) => {
        const self = u.user_id === me.user_id
        return <tr key={u.user_id} className={u.is_active ? '' : 'inactive'}>
          <td><strong>{u.full_name || '—'}</strong>{self && <Pill tone="blue">{T(hi, 'You', 'आप')}</Pill>}<small>{u.email || u.user_id.slice(0, 8)}</small></td>
          <td><select aria-label={T(hi, `Role for ${nameOf(u)}`, `${nameOf(u)} की भूमिका`)} value={u.role} disabled={self || busyId === u.user_id}
            onChange={(e) => update(u.user_id, { role: e.target.value }, T(hi,
              `Change ${nameOf(u)} to ${roleName(e.target.value, false)}?${e.target.value === 'consultant' ? ' Prefer the verification queue for new doctors.' : ''}`,
              `${nameOf(u)} की भूमिका ${roleName(e.target.value, true)} करें?${e.target.value === 'consultant' ? ' नए डॉक्टरों के लिए सत्यापन कतार बेहतर है।' : ''}`))}>
            {Object.keys(ROLE_LABEL).map((k) => <option key={k} value={k}>{roleName(k, hi)}</option>)}</select></td>
          <td>{u.patients}</td>
          <td>{u.last_sign_in_at ? timeAgo(u.last_sign_in_at, hi) : T(hi, 'Never', 'कभी नहीं')}</td>
          <td><button className={u.is_active ? 'text-btn' : 'secondary-btn'} disabled={self || busyId === u.user_id}
            onClick={() => update(u.user_id, { is_active: !u.is_active }, u.is_active ? T(hi, `Disable ${nameOf(u)}? They will be signed out of the API immediately.`, `${nameOf(u)} को बंद करें? वे तुरंत साइन-आउट हो जाएँगे।`) : null)}>
            {u.is_active ? T(hi, 'Disable', 'बंद करें') : T(hi, 'Enable', 'चालू करें')}</button></td>
        </tr>
      })}</tbody>
    </table></section>}
  </>
}

/* ------------------------------------------------------------------ audit log */
function AuditLog({ hi, header }) {
  const [action, setAction] = useState('')
  const events = useLoad(() => api.adminAudit({ action, limit: 150 }), action)
  return <>
    <WorkspaceHeader title={T(hi, 'Audit log', 'ऑडिट लॉग')} subtitle={T(hi, 'Append-only record of sign-ins, decisions and changes', 'साइन-इन, निर्णयों और बदलावों का स्थायी रिकॉर्ड')} {...header} />
    <div className="admin-tabs admin-tabs-wrap" role="tablist" data-tour="admin-audit">{AUDIT_FILTERS.map(([k, en, hin]) =>
      <button key={k || 'all'} role="tab" aria-selected={action === k} className={action === k ? 'active' : ''} onClick={() => setAction(k)}>{T(hi, en, hin)}</button>)}</div>
    <ErrorNote error={events.error} onRetry={events.reload} />
    {events.loading && !events.data && <Skeleton variant="panel" />}
    {events.data && !events.data.length && <Empty>{T(hi, 'No events yet.', 'अभी कोई घटना नहीं।')}</Empty>}
    {!!events.data?.length && <section className="panel admin-panel admin-table-wrap" data-tour="admin-audit"><table className="live-table admin-table">
      <thead><tr><th>{T(hi, 'When', 'कब')}</th><th>{T(hi, 'Who', 'किसने')}</th><th>{T(hi, 'What', 'क्या')}</th><th>{T(hi, 'Details', 'विवरण')}</th></tr></thead>
      <tbody>{events.data.map((ev) => <tr key={ev.event_id} className={/escalation\.create|reject|user_update/.test(ev.action) ? 'flag' : ''}>
        <td>{fmtDate(ev.created_at, hi)}</td>
        <td>{ev.actor_name || (ev.actor_user_id ? ev.actor_user_id.slice(0, 8) : T(hi, 'System', 'सिस्टम'))}</td>
        <td><code>{ev.action}</code></td>
        <td className="admin-meta">{Object.entries(ev.metadata || {}).filter(([, v]) => v !== null && v !== '' && !(Array.isArray(v) && !v.length)).slice(0, 4)
          .map(([k, v]) => `${humanize(k)}: ${Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ') || '—'}</td>
      </tr>)}</tbody>
    </table></section>}
  </>
}