import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { api, ApiError, newKey } from './api'
import { useLoad } from './hooks'
import {
  AGITATION, APPETITE, CONSENT, ESC_STATUS, MOOD, RELATIONS, SEVERITY, SEX_OPTIONS, SLEEP_QUALITY,
  TRIGGERS, friendlyDate, greetName, greeting, initials, label, lastDays, severityTone, timeAgo, todayISO,
} from './labels'
import { Empty, ErrorNote, Icon, PatientSelector, Pill, Sidebar, Skeleton, WorkspaceHeader } from './ui'
import { SafetyTrace, SuccessMark, TrendChart } from './viz'
import { AssessmentsPage } from './assessments'
import { VitalsPage } from './vitals'
import { InvestigationsPage } from './investigations'
import { LocationPage } from './location'
import { DeclineCard, SurakshaPanel } from './safety'
import { VoiceCheckIn } from './voice'
import { CaregiverEmergency } from './emergency'
import { dueText } from './progressUtil'
import PrintWorkspace from './print'
import { GuidedTour } from './tour'
import { useGuidedTour } from './tourState'

const T = (hi, en, hindi) => (hi ? hindi : en)

export default function CaregiverApp({ me, refreshMe, language, savedLanguage, setLanguage, goHome, onSignOut, setNotifications }) {
  const hi = language === 'hi'
  const [active, setActive] = useState('overview')
  const [chosenId, setChosenId] = useState(null)
  const [tourOpen, setTourOpen] = useGuidedTour(me)
  const patients = useLoad(() => api.listPatients(), me.user_id)

  useEffect(() => {
    let last = 0
    const reloadList = patients.reload
    const onStale = () => { if (Date.now() - last > 5000) { last = Date.now(); reloadList() } }
    window.addEventListener('ismriti:patients-stale', onStale)
    return () => window.removeEventListener('ismriti:patients-stale', onStale)
  }, [patients.reload])
  const list = patients.data?.items || []
  const selectedPatientId = list.some((p) => p.patient_id === chosenId) ? chosenId : list[0]?.patient_id ?? null
  const selected = list.find((p) => p.patient_id === selectedPatientId) || null

  // Escalations double as the notification feed.
  const escalations = useLoad(() => Promise.all([
    api.escalations(selectedPatientId, { limit: 20 }),
    api.assessmentSchedule(selectedPatientId).catch(() => []),
    api.location(selectedPatientId, 10).catch(() => null),
    api.patientEmergencies(selectedPatientId).catch(() => []),
  ]).then(([page, due, where, emergencies]) => {
    const pname = (list.find((p) => p.patient_id === selectedPatientId)?.full_name || '').split(' ')[0]
    const dueItems = due.filter((d) => d.status === 'due' || d.status === 'overdue').map((d) => ({
      id: `due-${selectedPatientId}-${d.kind}-${d.next_due}`,
      title: T(hi, `${({ adl: 'ADL check', cognitive: 'Memory screen', phq9: 'Mood check' })[d.kind] || 'Check'} due${pname ? ` for ${pname}` : ''}`, `${pname ? `${pname} की ` : ''}${({ adl: 'ADL जाँच', cognitive: 'याददाश्त जाँच', phq9: 'मन की जाँच' })[d.kind] || 'जाँच'} का समय`),
      message: dueText(d, hi),
      time: friendlyDate(d.next_due, hi),
    }))
    const away = where?.state === 'outside' ? [{
      id: `away-${selectedPatientId}-${where.device?.outside_since}`,
      title: T(hi, `${pname || 'Patient'} is outside the safe zone`, `${pname || 'मरीज़'} सुरक्षित दायरे से बाहर हैं`),
      message: T(hi, 'Open Location to see where they are.', 'वे कहाँ हैं, देखने के लिए लोकेशन खोलें।'),
      time: where.latest ? timeAgo(where.latest.recorded_at, hi) : '',
    }] : []
    const sos = (Array.isArray(emergencies) ? emergencies : []).filter((i) => i.status === 'open').map((i) => ({
      id: `sos-${i.incident_id}`,
      title: T(hi, `Emergency ${i.code}: help is being arranged`, `आपात ${i.code}: मदद की व्यवस्था हो रही है`),
      message: i.events.length ? (hi ? i.events[i.events.length - 1].family_message_hi : null) || i.events[i.events.length - 1].family_message : '',
      time: timeAgo(i.created_at, hi),
    }))
    setNotifications([...sos, ...away, ...dueItems, ...page.items.map((e) => ({
      id: e.escalation_id,
      title: `${label(SEVERITY, e.severity, hi)} · ${label(ESC_STATUS, e.status, hi)}`,
      message: e.next_step_message,
      time: timeAgo(e.created_at, hi),
    }))])
    page.due = due
    return page
  }), selectedPatientId && `${selectedPatientId}:${savedLanguage || me.preferred_language}`)

  const profileName = me.full_name || me.email || me.phone || T(hi, 'Caregiver', 'देखभालकर्ता')
  const header = { profileName, profileRole: T(hi, 'Caregiver', 'देखभालकर्ता'), onProfileClick: () => setActive('profile'), onTour: () => setTourOpen(true) }
  const shared = { hi, me, list, selected, selectedPatientId, setSelectedPatientId: setChosenId, setActive, header }
  const labels = hi
    ? [['overview', 'home', 'ओवरव्यू'], ['profile', 'user', 'प्रोफ़ाइल'], ['checkin', 'check', 'दैनिक चेक-इन'], ['vitals', 'pulse', 'वाइटल्स'], ['assessments', 'chart', 'आकलन'], ['location', 'pin', 'लोकेशन'], ['assistant', 'chat', 'AI सहायक'], ['investigations', 'flask', 'जाँच रिपोर्ट'], ['reports', 'report', 'रिपोर्ट']]
    : [['overview', 'home', 'Overview'], ['profile', 'user', 'Care profiles'], ['checkin', 'check', 'Daily check-in'], ['vitals', 'pulse', 'Vitals'], ['assessments', 'chart', 'Assessments'], ['location', 'pin', 'Location'], ['assistant', 'chat', 'AI assistant'], ['investigations', 'flask', 'Investigations'], ['reports', 'report', 'Reports']]

  let body
  if (patients.error && !patients.data) body = <><WorkspaceHeader title="iSmritiCare" subtitle="" {...header} /><ErrorNote error={patients.error} onRetry={patients.reload} /></>
  else if (!patients.data) body = <><Skeleton variant="header" /><Skeleton variant="panel" /><Skeleton variant="panel" /></>
  else if (!selected && active !== 'profile') body = <NoPatients {...shared} />
  else if (active === 'overview') body = <Overview {...shared} escalations={escalations} />
  else if (active === 'profile') body = <Profiles {...shared} refreshMe={refreshMe} reloadPatients={patients.reload} />
  else if (active === 'checkin') body = <CheckIn key={selectedPatientId} {...shared} onEscalation={escalations.reload} />
  else if (active === 'assessments') body = <AssessmentsPage key={selectedPatientId} {...shared} />
  else if (active === 'vitals') body = <VitalsPage key={selectedPatientId} {...shared} />
  else if (active === 'location') body = <LocationPage key={selectedPatientId} {...shared} />
  else if (active === 'assistant') body = <Assistant key={selectedPatientId} {...shared} language={language} onEscalation={escalations.reload} />
  else if (active === 'investigations') body = <InvestigationsPage key={selectedPatientId} {...shared} />
  else body = <Reports {...shared} />

  return <div className="workspace"><Sidebar items={labels} primary={['overview', 'checkin', 'vitals', 'assistant']} active={active} setActive={setActive} language={language} setLanguage={setLanguage} goHome={goHome} onSignOut={onSignOut} /><main className="workspace-main"><div className="view-anim" key={`${active}:${selectedPatientId}`}>{body}</div></main>{tourOpen && <GuidedTour role="caregiver" active={active} setActive={setActive} language={language} onClose={() => setTourOpen(false)} />}</div>
}

function NoPatients({ hi, header, setActive }) {
  return <>
    <WorkspaceHeader title={T(hi, 'Welcome to iSmritiCare', 'iSmritiCare में स्वागत है')} subtitle={T(hi, 'Start by adding the person you care for', 'जिनकी आप देखभाल करते हैं, उन्हें जोड़ें')} {...header} />
    <section className="panel live-center"><Icon name="heart" size={30} /><h2>{T(hi, 'No patients yet', 'अभी कोई मरीज़ नहीं')}</h2><p>{T(hi, 'Add a patient profile to start daily check-ins and use the care assistant.', 'दैनिक चेक-इन और सहायक के लिए मरीज़ की प्रोफ़ाइल जोड़ें।')}</p><button className="primary-btn" onClick={() => setActive('profile')}><Icon name="plus" size={16} />{T(hi, 'Add patient', 'मरीज़ जोड़ें')}</button></section>
  </>
}

/* ------------------------------------------------------------------ overview */
function Overview({ hi, me, list, selected, selectedPatientId, setSelectedPatientId, setActive, header, escalations }) {
  const days = lastDays(14)
  const logs = useLoad(() => api.listLogs(selectedPatientId, { from: days[0], limit: 31 }), selectedPatientId)
  const plan = useLoad(() => api.carePlans(selectedPatientId, 'current'), selectedPatientId)
  const latest = logs  // newest first
  const log = logs.data?.items?.[0]
  const open = (escalations.data?.items || []).filter((e) => e.status !== 'resolved')
  const firstName = greetName(me.full_name, T(hi, 'there', 'जी'))

  return <>
    <WorkspaceHeader title={`${greeting(hi)}, ${firstName}`} subtitle={open.length ? T(hi, `${open.length} alert(s) need attention`, `${open.length} अलर्ट पर ध्यान दें`) : T(hi, 'Here is today’s care overview', 'आज की देखभाल का सारांश')} {...header} />
    <div className="patient-banner" data-tour="patient-picker">
      <div className="patient-identity">
        <div className="avatar large">{initials(selected.full_name)}</div>
        <div><span>{T(hi, 'Caring for', 'देखभाल में')}</span><select className="patient-select" aria-label={T(hi, 'Select patient', 'मरीज़ चुनें')} value={selectedPatientId} onChange={(e) => setSelectedPatientId(e.target.value)}>{list.map((p) => <option key={p.patient_id} value={p.patient_id}>{p.full_name}</option>)}</select><p>{selected.age_years != null ? `${selected.age_years} ${T(hi, 'years', 'वर्ष')}` : ''}{selected.conditions?.length ? ` • ${selected.conditions.join(', ')}` : ''}</p></div>
      </div>
      <div className="patient-meta">
        <span><small>{T(hi, 'Last check-in', 'अंतिम चेक-इन')}</small><strong>{log ? friendlyDate(log.observed_on, hi) : latest.data ? T(hi, 'None yet', 'अभी नहीं') : '…'}</strong></span>
        <span><small>{T(hi, 'Open alerts', 'खुले अलर्ट')}</small><strong className={open.length ? 'live-text-red' : 'stable'}>{open.length ? open.length : <><i /> {T(hi, 'None', 'कोई नहीं')}</>}</strong></span>
      </div>
    </div>
    <CaregiverEmergency key={`em-${selectedPatientId}`} hi={hi} patientId={selectedPatientId} name={selected.full_name.split(' ')[0]} onChange={escalations.reload} />
    <div className="dashboard-grid">
      <section className="panel wellbeing-panel" data-tour="trend-chart">
        <div className="panel-head"><div><span className="eyebrow">{T(hi, 'Last 14 days', 'पिछले 14 दिन')}</span><h2>{T(hi, 'Sleep, mood & agitation', 'नींद, मनोदशा और बेचैनी')}</h2></div></div>
        <ErrorNote error={logs.error} onRetry={logs.reload} />
        {!logs.data && !logs.error ? <Skeleton variant="chart" /> : logs.data && !logs.data.items.length
          ? <Empty>{T(hi, 'No check-ins in the last two weeks. Add today’s to start the chart.', 'पिछले दो हफ़्तों में कोई चेक-इन नहीं। चार्ट शुरू करने के लिए आज का चेक-इन जोड़ें।')}</Empty>
          : <TrendChart days={days} logs={logs.data?.items || []} escalations={escalations.data?.items || []} planApprovedAt={plan.data?.[0]?.approved_at} hi={hi} />}
      </section>
      <section className="panel quick-panel"><div className="panel-head"><div><span className="eyebrow">{T(hi, 'Quick actions', 'जल्दी शुरू करें')}</span><h2>{T(hi, 'What would you like to do?', 'आज क्या करें?')}</h2></div></div>{(escalations.data?.due || []).filter((d) => d.status === 'due' || d.status === 'overdue').map((d) => <button key={d.kind} className="quick-action due" onClick={() => setActive('assessments')}><span className="quick-icon gold"><Icon name="chart" /></span><span><strong>{d.kind === 'adl' ? T(hi, 'ADL check is due', 'ADL जाँच का समय') : d.kind === 'phq9' ? T(hi, 'Mood check is due', 'मन की जाँच का समय') : T(hi, 'Memory screen is due', 'याददाश्त जाँच का समय')}</strong><small>{dueText(d, hi)}</small></span><Icon name="chevron" size={18} /></button>)}<button className="quick-action" onClick={() => setActive('checkin')}><span className="quick-icon green"><Icon name="check" /></span><span><strong>{T(hi, 'Complete daily check-in', 'दैनिक चेक-इन')}</strong><small>{T(hi, 'About 2 minutes', 'लगभग 2 मिनट')}</small></span><Icon name="chevron" size={18} /></button><button className="quick-action" onClick={() => setActive('vitals')}><span className="quick-icon green"><Icon name="pulse" /></span><span><strong>{T(hi, 'Record BP and vitals', 'BP और वाइटल्स दर्ज करें')}</strong><small>{T(hi, 'Lying and standing BP, sugar, weight', 'लेटकर और खड़े होकर BP, शुगर, वज़न')}</small></span><Icon name="chevron" size={18} /></button><button className="quick-action" onClick={() => setActive('assistant')}><span className="quick-icon gold"><Icon name="chat" /></span><span><strong>{T(hi, 'Ask the care assistant', 'सहायक से पूछें')}</strong><small>{T(hi, 'Answers with sources', 'स्रोतों सहित उत्तर')}</small></span><Icon name="chevron" size={18} /></button><button className="quick-action" onClick={() => setActive('investigations')}><span className="quick-icon green"><Icon name="flask" /></span><span><strong>{T(hi, 'Add medical reports', 'जाँच रिपोर्ट जोड़ें')}</strong><small>{T(hi, 'Lab tests, scans, prescriptions: photo or PDF', 'लैब जाँच, स्कैन, पर्चे: फ़ोटो या PDF')}</small></span><Icon name="chevron" size={18} /></button></section>
    </div>
    <DeclineCard key={`dc-${selectedPatientId}`} patientId={selectedPatientId} hi={hi} name={selected.full_name.split(' ')[0]} />
    <div className="metric-grid">
      <Metric icon="moon" label={T(hi, 'Sleep', 'नींद')} value={log ? (log.sleep?.duration_minutes != null ? `${(log.sleep.duration_minutes / 60).toFixed(1)} h` : label(SLEEP_QUALITY, log.sleep?.quality, hi)) : '—'} note={log ? label(SLEEP_QUALITY, log.sleep?.quality, hi) : ''} tone="green" />
      <Metric icon="heart" label={T(hi, 'Mood', 'मनोदशा')} value={log ? label(MOOD, log.mood, hi) : '—'} note={log ? friendlyDate(log.observed_on, hi) : ''} tone="rose" />
      <Metric icon="sun" label={T(hi, 'Appetite', 'भूख')} value={log ? label(APPETITE, log.appetite, hi) : '—'} note={log ? friendlyDate(log.observed_on, hi) : ''} tone="gold" />
      <Metric icon="chart" label={T(hi, 'Agitation', 'बेचैनी')} value={log ? label(AGITATION, log.agitation, hi) : '—'} note={log?.falls?.occurred ? T(hi, 'Fall reported', 'गिरने की सूचना') : ''} tone="blue" />
    </div>
    <section className="panel live-section">
      <div className="panel-head"><div><span className="eyebrow">{T(hi, 'Care plan', 'देखभाल योजना')}</span><h2>{T(hi, 'Approved by your Vaidya', 'आपके वैद्य द्वारा स्वीकृत')}</h2></div></div>
      <ErrorNote error={plan.error} onRetry={plan.reload} />
      {!plan.data && !plan.error && <Skeleton lines={3} />}
      {plan.data && !plan.data.length && <Empty>{T(hi, 'No approved care plan yet. Your Vaidya will share one after review.', 'अभी कोई स्वीकृत योजना नहीं। समीक्षा के बाद वैद्य साझा करेंगे।')}</Empty>}
      {(plan.data || []).map((cp) => <div key={cp.plan_id} className="live-plan">
        <h3 className="live-h3">{cp.title}</h3><p>{cp.summary}</p>
        <ul className="live-recs">{cp.recommendations.map((r, i) => <li key={i}><Icon name="check" size={16} /><span>{(hi ? r.text_hi || r.text_en : r.text_en || r.text_hi)}</span></li>)}</ul>
        <small className="live-meta">{T(hi, `Approved ${timeAgo(cp.approved_at, hi)}`, `स्वीकृत ${timeAgo(cp.approved_at, hi)}`)}</small>
      </div>)}
    </section>
    <SurakshaPanel key={`sk-${selectedPatientId}`} patientId={selectedPatientId} hi={hi} name={selected.full_name.split(' ')[0]} />
    <section className="panel live-section">
      <div className="panel-head"><div><span className="eyebrow">{T(hi, 'Safety alerts', 'सुरक्षा अलर्ट')}</span><h2>{T(hi, 'Escalations', 'एस्केलेशन')}</h2></div></div>
      <ErrorNote error={escalations.error} onRetry={escalations.reload} />
      {!escalations.data && !escalations.error && <Skeleton lines={2} />}
      {escalations.data && !escalations.data.items.length && <Empty>{T(hi, 'No alerts. Red flags from check-ins or questions will appear here.', 'कोई अलर्ट नहीं।')}</Empty>}
      <div className="alert-list">{(escalations.data?.items || []).slice(0, 5).map((e) => <EscalationCard key={e.escalation_id} e={e} hi={hi} />)}</div>
    </section>
  </>
}

function Metric({ icon, label: text, value, note, tone }) {
  return <article className="metric-card"><div className={`metric-icon ${tone}`}><Icon name={icon} /></div><div><span>{text}</span><strong>{value}</strong><small>{note}</small></div></article>
}

export function EscalationCard({ e, hi }) {
  return <article className={`live-alert ${e.severity} status-${e.status}`}>
    <div className="live-alert-head"><Pill tone={severityTone(e.severity)}>{label(SEVERITY, e.severity, hi)}</Pill><Pill tone={e.status === 'resolved' ? 'green' : 'neutral'}>{label(ESC_STATUS, e.status, hi)}</Pill><time>{timeAgo(e.created_at, hi)}</time></div>
    <h4 className="live-alert-title">{label(TRIGGERS, e.trigger_type, hi)}</h4>
    <p>{e.next_step_message}</p>
    <small>{e.source === 'daily_log' ? T(hi, 'From a daily check-in', 'दैनिक चेक-इन से') : T(hi, 'From an assistant question', 'सहायक प्रश्न से')}</small>
  </article>
}

/* ------------------------------------------------------------------ profiles */
function Profiles({ hi, me, list, selected, selectedPatientId, setSelectedPatientId, header, refreshMe, reloadPatients }) {
  const [mode, setMode] = useState(list.length ? 'edit' : 'new')
  const editing = mode === 'edit' && selected
  return <>
    <WorkspaceHeader title={T(hi, 'Care profiles', 'देखभाल प्रोफ़ाइल')} subtitle={T(hi, 'Your details, the patient’s details and the care team', 'आपकी, मरीज़ की और देखभाल टीम की जानकारी')} {...header} />
    <div className="profile-forms">
      <div className="profile-selector-row">
        <section className="panel profile-selector">
          <label>{T(hi, 'Select patient', 'मरीज़ चुनें')}<select value={editing ? selectedPatientId : ''} onChange={(e) => { setSelectedPatientId(e.target.value); setMode('edit') }} disabled={!list.length}>{mode === 'new' && <option value="">{T(hi, 'New patient…', 'नया मरीज़…')}</option>}{list.map((p) => <option key={p.patient_id} value={p.patient_id}>{p.full_name}</option>)}</select></label>
          <button type="button" className="secondary-btn add-profile-btn" onClick={() => setMode('new')}><Icon name="plus" size={16} />{T(hi, 'Add patient', 'मरीज़ जोड़ें')}</button>
        </section>
      </div>
      {editing
        ? <PatientEditor key={selectedPatientId} hi={hi} patientId={selectedPatientId} onSaved={reloadPatients} />
        : <PatientForm key="new" hi={hi} initial={null} onSaved={async (created) => { await reloadPatients(); setSelectedPatientId(created.patient_id); setMode('edit') }} />}
      {editing && <CareTeam key={`team-${selectedPatientId}`} hi={hi} patientId={selectedPatientId} canManage={selected.my_access.access_scope === 'manage'} />}
      {editing && <Consents key={`consent-${selectedPatientId}`} hi={hi} patientId={selectedPatientId} canManage={selected.my_access.access_scope === 'manage'} />}
      <YourDetails key={`${me.full_name}-${me.phone}-${me.preferred_language}`} hi={hi} me={me} refreshMe={refreshMe} />
      <AccountSecurity hi={hi} />
    </div>
  </>
}

function PatientEditor({ hi, patientId, onSaved }) {
  const detail = useLoad(() => api.getPatient(patientId), patientId)
  if (detail.error && !detail.data) return <ErrorNote error={detail.error} onRetry={detail.reload} />
  if (!detail.data) return <Skeleton variant="panel" />
  return <PatientForm key={`${detail.data.patient_id}-${detail.data.version}`} hi={hi} initial={detail.data} onSaved={() => { detail.reload(); onSaved() }} onConflict={detail.reload} />
}

const toForm = (p) => ({
  full_name: p?.full_name || '', age_years: p?.age_years ?? '', sex: p?.sex || 'not_recorded',
  preferred_language: p?.preferred_language || 'hi', conditions: (p?.conditions || []).join(', '),
  medical_history: p?.medical_history || '', current_treatment: p?.current_treatment || '',
  current_medicines: p?.current_medicines || '', allergies: p?.allergies || '',
  treating_clinician: p?.treating_clinician || '', relationship_label: 'Daughter',
})

function PatientForm({ hi, initial, onSaved, onConflict }) {
  const [form, setForm] = useState(() => toForm(initial))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)
  const readOnly = initial && initial.my_access?.access_scope !== 'manage'
  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setSaved(false) }

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true); setError(null)
    const text = (v) => (v.trim() ? v.trim() : null)
    const body = {
      full_name: form.full_name.trim(),
      age_years: form.age_years === '' ? null : Number(form.age_years),
      sex: form.sex,
      preferred_language: form.preferred_language,
      relevant_conditions: form.conditions.split(',').map((c) => c.trim()).filter(Boolean),
      medical_history: text(form.medical_history),
      current_treatment: text(form.current_treatment),
      current_medicines: text(form.current_medicines),
      allergies: text(form.allergies),
      treating_clinician: text(form.treating_clinician),
    }
    try {
      if (initial) {
        await api.updatePatient(initial.patient_id, { ...body, version: initial.version })
        setSaved(true)
        onSaved()
      } else {
        const created = await api.createPatient({ ...body, relationship_label: form.relationship_label })
        onSaved(created)
      }
    } catch (err) {
      setError(err)
      if (err instanceof ApiError && err.code === 'VERSION_CONFLICT') onConflict?.()
    } finally {
      setBusy(false)
    }
  }

  const field = (k, text, type = 'text', extra = {}) => <label key={k}>{text}<input type={type} value={form[k]} onChange={set(k)} disabled={readOnly} {...extra} /></label>
  const area = (k, text, placeholder, max) => <label className="profile-wide" key={k}>{text}<textarea value={form[k]} onChange={set(k)} placeholder={placeholder} maxLength={max} disabled={readOnly} /></label>

  return <form className="panel profile-section" onSubmit={submit}>
    <div className="profile-section-heading"><div><span className="eyebrow">{initial ? T(hi, 'Patient', 'मरीज़') : T(hi, 'New patient', 'नया मरीज़')}</span><h2>{T(hi, 'Patient details', 'मरीज़ की जानकारी')}</h2></div></div>
    {readOnly && <div className="live-note">{T(hi, 'Only the managing caregiver can edit these details.', 'केवल मुख्य देखभालकर्ता ही बदलाव कर सकते हैं।')}</div>}
    <div className="profile-fields">
      {field('full_name', T(hi, 'Full name', 'पूरा नाम'), 'text', { required: true, maxLength: 100 })}
      {field('age_years', T(hi, 'Age', 'आयु'), 'number', { min: 0, max: 120 })}
      <label>{T(hi, 'Gender', 'लिंग')}<select value={form.sex} onChange={set('sex')} disabled={readOnly}>{SEX_OPTIONS.map(([v, en, h]) => <option key={v} value={v}>{hi ? h : en}</option>)}</select></label>
      <label>{T(hi, 'Preferred language', 'पसंदीदा भाषा')}<select value={form.preferred_language} onChange={set('preferred_language')} disabled={readOnly}><option value="hi">हिन्दी</option><option value="en">English</option></select></label>
      {!initial && <label>{T(hi, 'Your relationship to the patient', 'मरीज़ से आपका संबंध')}<select value={form.relationship_label} onChange={set('relationship_label')}>{RELATIONS.map(([v, h]) => <option key={v} value={v}>{hi ? h : v}</option>)}</select></label>}
      {field('conditions', T(hi, 'Conditions (as recorded by clinician, comma-separated)', 'स्थितियाँ (चिकित्सक के अनुसार, कॉमा से अलग)'))}
      {area('medical_history', T(hi, 'Past health history', 'पिछला स्वास्थ्य इतिहास'), T(hi, 'Previous conditions, surgeries, hospital stays', 'पिछली बीमारियाँ, सर्जरी, अस्पताल में भर्ती'), 2000)}
      {area('current_treatment', T(hi, 'Current treatment', 'वर्तमान उपचार'), T(hi, 'As provided by the treating clinician', 'चिकित्सक के अनुसार'), 2000)}
      {area('current_medicines', T(hi, 'Current medicines', 'वर्तमान दवाएँ'), T(hi, 'Name and schedule exactly as prescribed', 'नाम और समय, जैसा लिखा गया है'), 2000)}
      {area('allergies', T(hi, 'Allergies and reactions', 'एलर्जी और प्रतिक्रियाएँ'), T(hi, 'Or “None known”', 'या “कोई ज्ञात नहीं”'), 1000)}
      {field('treating_clinician', T(hi, 'Treating clinician / Vaidya', 'उपचार करने वाले चिकित्सक'), 'text', { maxLength: 100 })}
    </div>
    <ErrorNote error={error} />
    {!readOnly && <div className="profile-save-row"><p>{T(hi, 'Medicines and allergies are shown to your Vaidya. They are never sent to the AI assistant.', 'दवाएँ और एलर्जी वैद्य को दिखती हैं, AI सहायक को कभी नहीं भेजी जातीं।')}</p><button className="primary-btn" type="submit" disabled={busy}>{busy ? T(hi, 'Saving…', 'सहेजा जा रहा है…') : saved ? T(hi, 'Saved', 'सहेजा गया') : initial ? T(hi, 'Save changes', 'परिवर्तन सहेजें') : T(hi, 'Create patient', 'मरीज़ बनाएँ')}<Icon name="check" size={17} /></button></div>}
  </form>
}

function CareTeam({ hi, patientId, canManage }) {
  const team = useLoad(() => api.team(patientId), patientId)
  const vaidyas = useLoad(() => api.consultants(), canManage ? 'directory' : null)
  const [pick, setPick] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const me = team.data?.caregivers.find((c) => c.is_me)

  const run = async (fn) => {
    setBusy(true); setError(null)
    try { await fn(); team.reload() } catch (err) { setError(err) } finally { setBusy(false) }
  }
  const assigned = new Set((team.data?.consultants || []).map((c) => c.user_id))
  const options = (vaidyas.data || []).filter((v) => !assigned.has(v.user_id))

  return <section className="panel profile-section">
    <div className="profile-section-heading"><div><span className="eyebrow">{T(hi, 'Care team', 'देखभाल टीम')}</span><h2>{T(hi, 'Who is looking after this patient', 'इस मरीज़ की देखभाल कौन करता है')}</h2></div></div>
    <ErrorNote error={team.error || vaidyas.error || error} onRetry={team.error ? team.reload : vaidyas.error ? vaidyas.reload : undefined} />
    {!team.data ? <Skeleton lines={2} /> : <div className="live-team">
      {team.data.caregivers.map((c) => <div key={c.user_id} className="live-team-row"><div className="avatar">{initials(c.full_name)}</div><div><strong>{c.full_name || '—'}{c.is_me ? T(hi, ' (you)', ' (आप)') : ''}</strong><small>{c.detail} · {c.access_scope}</small></div></div>)}
      {team.data.consultants.map((c) => <div key={c.user_id} className="live-team-row"><div className="avatar vaidya">{initials(c.full_name)}</div><div><strong>{c.full_name || '—'}</strong><small>Vaidya · {c.detail}</small></div></div>)}
      {!team.data.consultants.length && <div className="live-note">{T(hi, 'No Vaidya assigned yet — red flags will be recorded but nobody will be notified.', 'अभी कोई वैद्य नियुक्त नहीं है — अलर्ट दर्ज होंगे पर किसी को सूचना नहीं जाएगी।')}</div>}
    </div>}
    {me && <label className="live-inline">{T(hi, 'Your relationship', 'आपका संबंध')}<select value={me.detail} disabled={busy} onChange={(e) => run(() => api.updateMyRelationship(patientId, e.target.value))}>{[...new Set([me.detail, ...RELATIONS.map(([v]) => v)])].map((v) => <option key={v} value={v}>{hi ? (RELATIONS.find(([x]) => x === v)?.[1] || v) : v}</option>)}</select></label>}
    {canManage && <div className="live-inline">
      <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label={T(hi, 'Choose a Vaidya', 'वैद्य चुनें')}><option value="">{vaidyas.loading ? T(hi, 'Loading Vaidyas…', 'लोड हो रहा है…') : options.length ? T(hi, 'Choose a Vaidya…', 'वैद्य चुनें…') : T(hi, 'No other Vaidyas available', 'कोई अन्य वैद्य नहीं')}</option>{options.map((v) => <option key={v.user_id} value={v.user_id}>{v.full_name || v.user_id.slice(0, 8)}</option>)}</select>
      <button className="secondary-btn" disabled={!pick || busy} onClick={() => run(async () => { await api.assignConsultant(patientId, pick); setPick('') })}>{T(hi, 'Assign Vaidya', 'वैद्य नियुक्त करें')}</button>
    </div>}
  </section>
}

function Consents({ hi, patientId, canManage }) {
  const consents = useLoad(() => api.consents(patientId), patientId)
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null)
  const toggle = async (s, accepted) => {
    setBusy(s.consent_type); setError(null)
    try {
      await api.recordConsent({ patient_id: patientId, consent_type: s.consent_type, version: s.current_version, accepted })
      consents.reload()
    } catch (err) { setError(err) } finally { setBusy(null) }
  }
  return <section className="panel profile-section">
    <div className="profile-section-heading"><div><span className="eyebrow">{T(hi, 'Consent', 'सहमति')}</span><h2>{T(hi, 'Permissions for this patient', 'इस मरीज़ के लिए अनुमतियाँ')}</h2></div></div>
    <ErrorNote error={consents.error || error} onRetry={consents.error ? consents.reload : undefined} />
    {!consents.data ? <Skeleton lines={3} /> : <div className="live-consents">{consents.data.state.map((s) => <div key={s.consent_type} className="live-consent-row">
      <div><strong>{label(CONSENT, s.consent_type, hi)}</strong><small>{s.accepted ? T(hi, `Given · ${s.current_version}`, `दी गई · ${s.current_version}`) : s.latest ? T(hi, 'Withdrawn or outdated', 'वापस ली गई / पुरानी') : T(hi, 'Not given', 'नहीं दी गई')}</small></div>
      {canManage ? <button className={s.accepted ? 'secondary-btn' : 'primary-btn'} disabled={busy === s.consent_type} onClick={() => toggle(s, !s.accepted)}>{s.accepted ? T(hi, 'Withdraw', 'वापस लें') : T(hi, 'Give consent', 'सहमति दें')}</button> : <Pill tone={s.accepted ? 'green' : 'neutral'}>{s.accepted ? '✓' : '—'}</Pill>}
    </div>)}</div>}
  </section>
}

function YourDetails({ hi, me, refreshMe }) {
  const [form, setForm] = useState({ full_name: me.full_name || '', phone: me.phone || '', preferred_language: me.preferred_language || 'en' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const submit = async (event) => {
    event.preventDefault()
    setBusy(true); setError(null)
    try {
      await api.updateMe({ full_name: form.full_name.trim(), phone: form.phone.trim() || null, preferred_language: form.preferred_language })
      refreshMe()
    } catch (err) { setError(err) } finally { setBusy(false) }
  }
  return <form className="panel profile-section" onSubmit={submit}>
    <div className="profile-section-heading"><div><span className="eyebrow">{T(hi, 'Family caregiver', 'परिवार का देखभालकर्ता')}</span><h2>{T(hi, 'Your details', 'आपकी जानकारी')}</h2></div></div>
    <div className="profile-fields">
      <label>{T(hi, 'Full name', 'पूरा नाम')}<input value={form.full_name} onChange={set('full_name')} required maxLength={50} /></label>
      <label>{T(hi, 'Phone number', 'फ़ोन नंबर')}<input type="tel" value={form.phone} onChange={set('phone')} pattern="^(\+91)?[6-9]\d{9}$" placeholder="+919876543210" /></label>
      <label>{T(hi, 'App language', 'ऐप की भाषा')}<select value={form.preferred_language} onChange={set('preferred_language')}><option value="hi">हिन्दी</option><option value="en">English</option></select></label>
      <label>{T(hi, 'Signed in as', 'साइन-इन खाता')}<input value={me.email || me.phone || ''} disabled /></label>
    </div>
    <ErrorNote error={error} />
    <div className="profile-save-row"><p /><button className="primary-btn" type="submit" disabled={busy}>{busy ? '…' : T(hi, 'Save my details', 'मेरी जानकारी सहेजें')}<Icon name="check" size={17} /></button></div>
  </form>
}

function AccountSecurity({ hi }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const changePassword = async (event) => {
    event.preventDefault()
    setError(''); setNotice('')
    if (newPassword.length < 8) { setError(T(hi, 'Use at least 8 characters for your new password.', 'नया पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।')); return }
    if (newPassword !== confirmPassword) { setError(T(hi, 'The new passwords do not match.', 'नए पासवर्ड मेल नहीं खाते।')); return }
    setBusy(true)
    try {
      const { data } = await supabase.auth.getUser()
      const user = data.user
      const identity = user?.email ? { email: user.email } : user?.phone ? { phone: user.phone } : null
      if (!identity) throw new Error('Sign in again to change your password.')
      const { error: signInError } = await supabase.auth.signInWithPassword({ ...identity, password: currentPassword })
      if (signInError) throw signInError
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
      if (updateError) throw updateError
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('')
      setNotice(T(hi, 'Password updated successfully.', 'पासवर्ड अपडेट हो गया।'))
    } catch (reason) {
      setError(reason?.message || T(hi, 'Could not update the password.', 'पासवर्ड अपडेट नहीं हो सका।'))
    } finally {
      setBusy(false)
    }
  }

  return <section className="panel profile-section account-security">
    <div className="profile-section-heading"><div><span className="eyebrow">{T(hi, 'Account security', 'खाता सुरक्षा')}</span><h2>{T(hi, 'Change password', 'पासवर्ड बदलें')}</h2></div></div>
    <form className="account-password-form" onSubmit={changePassword}>
      <div className="profile-fields">
        <label>{T(hi, 'Current password', 'वर्तमान पासवर्ड')}<input type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required /></label>
        <label>{T(hi, 'New password', 'नया पासवर्ड')}<input type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} required /></label>
        <label>{T(hi, 'Confirm new password', 'नए पासवर्ड की पुष्टि करें')}<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} minLength={8} required /></label>
      </div>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {notice && <p className="auth-notice" role="status">{notice}</p>}
      <div className="account-password-actions"><p>{T(hi, 'Your current password is checked before changing it.', 'पासवर्ड बदलने से पहले वर्तमान पासवर्ड जाँचा जाता है।')}</p><button className="primary-btn" type="submit" disabled={busy}>{busy ? '…' : T(hi, 'Change password', 'पासवर्ड बदलें')}</button></div>
    </form>
  </section>
}

/* ------------------------------------------------------------------ check-in */
function Choices({ options, value, onChange }) {
  return <div className="choice-row live-choices">{options.map(([v, text]) => <button type="button" key={v} className={value === v ? 'selected' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>{text}</button>)}</div>
}

const enumOptions = (map, hi) => Object.keys(map).map((k) => [k, label(map, k, hi)])
const TRI = (hi) => [['yes', T(hi, 'Yes', 'हाँ')], ['no', T(hi, 'No', 'नहीं')], ['unsure', T(hi, 'Not sure', 'पता नहीं')]]
const triValue = (v) => (v === 'yes' ? true : v === 'no' ? false : null)

function CheckIn({ hi, list, selected, selectedPatientId, setSelectedPatientId, header, onEscalation }) {
  const blank = { observed_on: todayISO(), hours: '', quality: 'not_recorded', appetite: 'not_observed', mood: 'not_observed', agitation: 'not_observed', fall: 'unknown', head_struck: 'unsure', lost_consciousness: 'unsure', injury_visible: 'unsure', able_to_get_up: 'unsure', note: '' }
  const [form, setForm] = useState(blank)
  const [key, setKey] = useState(newKey)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const recent = useLoad(() => api.listLogs(selectedPatientId, { limit: 7 }), selectedPatientId)
  const canWrite = selected.my_access.access_scope !== 'view'
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }))
  const [beforeVoice, setBeforeVoice] = useState(null)
  const [filled, setFilled] = useState([])
  const applyVoice = (fields, text) => {
    setBeforeVoice(form)
    setForm((f) => ({ ...f, ...fields, note: f.note.trim() ? f.note : text.slice(0, 500) }))
    setFilled(Object.keys(fields))
    setTimeout(() => setFilled([]), 2600)
  }
  const undoVoice = () => { if (beforeVoice) setForm(beforeVoice); setBeforeVoice(null); setFilled([]) }
  const glow = (...keys) => (keys.some((k) => filled.includes(k)) ? ' voice-filled' : '')

  const submit = async () => {
    setBusy(true); setError(null)
    const body = {
      observed_on: form.observed_on,
      sleep: { duration_minutes: form.hours === '' ? null : Math.round(Number(form.hours) * 60), quality: form.quality },
      appetite: form.appetite, mood: form.mood, agitation: form.agitation,
      falls: form.fall === 'yes'
        ? { occurred: true, incident_details: { head_struck: triValue(form.head_struck), lost_consciousness: triValue(form.lost_consciousness), injury_visible: triValue(form.injury_visible), able_to_get_up: triValue(form.able_to_get_up) } }
        : { occurred: form.fall === 'no' ? false : null },
      note: form.note.trim() || null,
    }
    try {
      const res = await api.createLog(selectedPatientId, body, key)
      setResult(res)
      setKey(newKey())
      recent.reload()
      if (res.safety.outcome === 'escalated') onEscalation()
    } catch (err) { setError(err) } finally { setBusy(false) }
  }

  const name = selected.full_name
  return <>
    <WorkspaceHeader title={T(hi, 'Daily check-in', 'दैनिक चेक-इन')} subtitle={T(hi, `Share how ${name} is doing`, `${name} आज कैसे हैं`)} {...header} />
    <PatientSelector patients={list} selectedPatientId={selectedPatientId} setSelectedPatientId={setSelectedPatientId} hi={hi} label={T(hi, 'Check-in for', 'इस मरीज़ के लिए चेक-इन')} />
    {result ? <div className="success-view">
      <SuccessMark />
      <h2>{T(hi, 'Check-in saved', 'चेक-इन सहेजा गया')}</h2>
      <p>{T(hi, `Observations for ${result.log.observed_on} are recorded.`, `${result.log.observed_on} की जानकारी दर्ज हो गई।`)}</p>
      {result.safety.outcome === 'escalated' && <EscalationCard e={result.safety.escalation} hi={hi} />}
      <button className="primary-btn" onClick={() => { setResult(null); setForm(blank); setBeforeVoice(null) }}>{T(hi, 'Log another day', 'दूसरा दिन दर्ज करें')}</button>
    </div> : <div className="checkin-layout">
      <section className="panel checkin-form" data-tour="checkin-form">
        {!canWrite && <div className="live-note">{T(hi, 'You have view-only access for this patient.', 'इस मरीज़ के लिए आपके पास केवल देखने की अनुमति है।')}</div>}
        <h2>{T(hi, 'How was the day?', 'दिन कैसा रहा?')}</h2>
        <p className="form-lead">{T(hi, 'Choose what applies. “Not sure” is always fine — don’t guess.', 'जो लागू हो चुनें। “पता नहीं” भी ठीक है — अनुमान न लगाएँ।')}</p>
        <VoiceCheckIn key={selectedPatientId} hi={hi} name={name.split(' ')[0]} disabled={!canWrite} onApply={applyVoice} onUndo={undoVoice} />
        <div className="form-section"><label>{T(hi, 'Date', 'तारीख')}</label><input className="live-input" type="date" value={form.observed_on} max={todayISO()} onChange={set('observed_on')} /></div>
        <div className={`form-section${glow('hours', 'quality')}`}><label>{T(hi, 'Sleep', 'नींद')} <small>{T(hi, 'hours (optional)', 'घंटे (वैकल्पिक)')}</small></label><input className="live-input" type="number" min="0" max="24" step="0.5" value={form.hours} onChange={set('hours')} placeholder="7.5" /><Choices options={enumOptions(SLEEP_QUALITY, hi)} value={form.quality} onChange={set('quality')} /></div>
        <div className={`form-section${glow('appetite')}`}><label>{T(hi, 'Appetite', 'भूख')}</label><Choices options={enumOptions(APPETITE, hi)} value={form.appetite} onChange={set('appetite')} /></div>
        <div className={`form-section${glow('mood')}`}><label>{T(hi, 'Mood', 'मनोदशा')}</label><Choices options={enumOptions(MOOD, hi)} value={form.mood} onChange={set('mood')} /></div>
        <div className={`form-section${glow('agitation')}`}><label>{T(hi, 'Agitation / restlessness', 'बेचैनी')}</label><Choices options={enumOptions(AGITATION, hi)} value={form.agitation} onChange={set('agitation')} /></div>
        <div className={`form-section${glow('fall', 'head_struck', 'lost_consciousness', 'able_to_get_up')}`}><label>{T(hi, 'Any fall today?', 'क्या आज गिरे?')}</label><Choices options={[['no', T(hi, 'No', 'नहीं')], ['yes', T(hi, 'Yes', 'हाँ')], ['unknown', T(hi, 'Not observed', 'नहीं देखा')]]} value={form.fall} onChange={set('fall')} />
          {form.fall === 'yes' && <div className="live-fall">
            {[['head_struck', T(hi, 'Did they hit their head?', 'क्या सिर पर चोट लगी?')], ['lost_consciousness', T(hi, 'Did they lose consciousness?', 'क्या बेहोश हुए?')], ['injury_visible', T(hi, 'Any visible injury?', 'कोई दिखने वाली चोट?')], ['able_to_get_up', T(hi, 'Could they get up?', 'क्या उठ पाए?')]].map(([k, q]) => <div key={k}><span>{q}</span><Choices options={TRI(hi)} value={form[k]} onChange={set(k)} /></div>)}
          </div>}
        </div>
        <div className="form-section"><label>{T(hi, 'Other observations', 'अन्य अवलोकन')} <small>{T(hi, 'Optional', 'वैकल्पिक')}</small></label><textarea value={form.note} maxLength={500} onChange={set('note')} placeholder={T(hi, 'Example: Slight confusion in the evening…', 'उदाहरण: शाम को थोड़ी उलझन…')} /></div>
        <ErrorNote error={error} />
        <button className="primary-btn save-checkin" onClick={submit} disabled={busy || !canWrite}>{busy ? T(hi, 'Saving…', 'सहेजा जा रहा है…') : T(hi, 'Save check-in', 'चेक-इन सहेजें')}<Icon name="arrow" size={18} /></button>
      </section>
      <aside className="checkin-aside">
        <span className="aside-icon"><Icon name="heart" /></span>
        <h3>{T(hi, 'Recent check-ins', 'हाल के चेक-इन')}</h3>
        {recent.data && !recent.data.items.length && <p>{T(hi, 'None yet.', 'अभी नहीं।')}</p>}
        <ul className="live-recent">{(recent.data?.items || []).map((l) => <li key={l.log_id}><strong>{l.observed_on}</strong><span>{label(MOOD, l.mood, hi)} · {label(APPETITE, l.appetite, hi)}{l.falls?.occurred ? ` · ${T(hi, 'fall', 'गिरे')}` : ''}</span></li>)}</ul>
        <p>{T(hi, 'Describe what you noticed; avoid guessing a diagnosis. Falls and severe agitation are sent to the Vaidya automatically.', 'जो देखा वही लिखें। गिरना और गंभीर बेचैनी अपने-आप वैद्य को भेजी जाती है।')}</p>
      </aside>
    </div>}
  </>
}

/* ------------------------------------------------------------------ assistant */
// Common questions. The full texts match the backend's saved answers (scripts/build_saved_answers.py) and the
// questions scripts/preflight.py warms, so a tap gets a fast answer and still works if AyurParam is offline.
const SUGGESTED = [
  { en: ["Can't sleep at night", "She can't sleep at night, what can we do?"], hi: ['रात में नींद नहीं', 'माँ को रात में नींद नहीं आती, क्या करें?'] },
  { en: ['Restless in the evening', 'She gets restless and agitated in the evening, what can I do?'], hi: ['शाम को बेचैनी', 'शाम को माँ बेचैन और चिड़चिड़ी हो जाती हैं, क्या करें?'] },
  { en: ['Repeats questions', 'He asks the same question again and again. What should I do?'], hi: ['बार-बार सवाल', 'वे एक ही सवाल बार-बार पूछते हैं, क्या करें?'] },
]

function Assistant({ hi, list, selected, selectedPatientId, setSelectedPatientId, header, language, onEscalation }) {
  const conversations = useLoad(() => api.conversations(selectedPatientId), selectedPatientId)
  const [convChoice, setConvChoice] = useState(null) // null = latest, 'new' = start fresh
  const convId = convChoice === 'new' ? null : convChoice || conversations.data?.items?.[0]?.conversation_id || null
  const thread = useLoad(() => api.conversation(convId), convId)
  const [question, setQuestion] = useState('')
  const [pending, setPending] = useState(null)
  const [error, setError] = useState(null)
  const [needsConsent, setNeedsConsent] = useState(false)
  const canManage = selected.my_access.access_scope === 'manage'
  const lang = language === 'hi' ? 'hi' : 'en'

  const send = async (text = question) => {
    const q = text.trim()
    if (!q || pending) return
    setPending(q); setError(null); setNeedsConsent(false); setQuestion('')
    try {
      let id = convId
      if (!id) {
        const created = await api.createConversation(selectedPatientId, lang)
        id = created.conversation_id
        setConvChoice(id)
        conversations.reload()
      }
      const result = await api.ask(id, q, lang, newKey())
      if (result.status === 'escalated') onEscalation()
      thread.reload()
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CONSENT_REQUIRED') { setNeedsConsent(true); setQuestion(q) } else { setError(err); setQuestion(q) }
      thread.reload()
    } finally {
      setPending(null)
    }
  }

  const giveConsent = async () => {
    try {
      const state = await api.consents(selectedPatientId)
      const ai = state.state.find((s) => s.consent_type === 'ai_assistant')
      await api.recordConsent({ patient_id: selectedPatientId, consent_type: 'ai_assistant', version: ai.current_version, accepted: true })
      setNeedsConsent(false)
      send(question)
    } catch (err) { setError(err) }
  }

  const messages = thread.data?.messages || []
  const scroller = useRef(null)
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages.length, pending, needsConsent, error])
  return <>
    <WorkspaceHeader title={T(hi, 'Care assistant', 'देखभाल सहायक')} subtitle={T(hi, `Source-grounded guidance for ${selected.full_name}`, `${selected.full_name} के लिए स्रोत-सत्यापित मार्गदर्शन`)} {...header} />
    <PatientSelector patients={list} selectedPatientId={selectedPatientId} setSelectedPatientId={setSelectedPatientId} hi={hi} label={T(hi, 'Assistance for', 'सहायता के लिए मरीज़')} />
    <div className="assistant-layout">
      <section className="assistant-chat" data-tour="assistant-chat">
        <div className="chat-messages" ref={scroller}>
          <div className="chat-message bot"><span className="bot-avatar"><Icon name="heart" size={17} /></span><div>{T(hi, 'Hello. I’m the iSmritiCare assistant. I share source-checked general care information — I never diagnose or prescribe.', 'नमस्ते। मैं iSmritiCare सहायक हूँ। मैं स्रोत-सत्यापित सामान्य जानकारी देता हूँ — निदान या दवा नहीं।')}</div></div>
          {thread.loading && !thread.data && <Skeleton lines={3} />}
          <ErrorNote error={thread.error} onRetry={thread.reload} />
          {messages.map((m) => m.sender === 'caregiver'
            ? <div className="chat-message user" key={m.message_id}><div>{m.text}</div></div>
            : <AssistantMessage key={m.message_id} r={m.result} hi={hi} />)}
          {pending && <><div className="chat-message user"><div>{pending}</div></div><div className="chat-message bot"><span className="bot-avatar"><Icon name="heart" size={17} /></span><div><SafetyTrace live hi={hi} /></div></div></>}
          {needsConsent && <div className="live-note">
            <span>{T(hi, 'AI assistant consent is needed for this patient before asking questions.', 'प्रश्न पूछने से पहले इस मरीज़ के लिए AI सहायक की सहमति ज़रूरी है।')}</span>
            {canManage ? <button onClick={giveConsent}>{T(hi, 'Give consent & ask', 'सहमति दें और पूछें')}</button> : <small>{T(hi, ' Ask the managing caregiver to give consent.', ' मुख्य देखभालकर्ता से सहमति देने को कहें।')}</small>}
          </div>}
          <ErrorNote error={error} />
        </div>
        <div className="chat-suggest" role="group" aria-label={T(hi, 'Common questions', 'आम सवाल')}>
          {SUGGESTED.map((s) => { const [short, full] = s[lang]; return <button key={full} type="button" onClick={() => send(full)} disabled={!!pending} title={full}>{short}</button> })}
        </div>
        <div className="chat-input">
          <input value={question} maxLength={2000} onChange={(e) => setQuestion(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder={T(hi, 'Ask about care routines…', 'अपना प्रश्न लिखें…')} disabled={!!pending} />
          <button onClick={() => send()} aria-label="Send" disabled={!!pending}><Icon name="arrow" /></button>
        </div>
      </section>
      <aside className="assistant-aside" data-tour="assistant-sources">
        <button className="secondary-btn live-full" onClick={() => setConvChoice('new')}><Icon name="plus" size={16} />{T(hi, 'New conversation', 'नई बातचीत')}</button>
        <h3>{T(hi, 'Safe guidance', 'सुरक्षित सहायक')}</h3>
        <div className="safety-item"><Icon name="shield" /><span><strong>{T(hi, 'Cited sources', 'प्रमाणित स्रोत')}</strong><small>{T(hi, 'Unverified answers are withheld', 'असत्यापित उत्तर नहीं दिखाए जाते')}</small></span></div>
        <div className="safety-item"><Icon name="phone" /><span><strong>{T(hi, 'Emergency aware', 'आपातकाल अलर्ट')}</strong><small>{T(hi, 'Red flags go to the Vaidya, not the AI', 'गंभीर संकेत AI नहीं, वैद्य को जाते हैं')}</small></span></div>
        <p className="assistant-disclaimer">{T(hi, 'This assistant does not diagnose or prescribe. In an emergency, get in-person medical help.', 'यह सहायक निदान या दवा निर्देश नहीं देता। आपात स्थिति में तुरंत चिकित्सा सहायता लें।')}</p>
      </aside>
    </div>
  </>
}

function citationText(c) {
  const parts = [c.work, c.section, c.chapter && `ch. ${c.chapter}`, c.page && `p. ${c.page}`].filter(Boolean)
  return parts.length ? parts.join(' · ') : c.source_id
}

function AssistantMessage({ r, hi }) {
  if (!r) return null
  const bot = (children, cls = '') => <div className={`chat-message bot ${cls}`}><span className="bot-avatar"><Icon name={cls ? 'alert' : 'heart'} size={17} /></span><div><SafetyTrace result={r} hi={hi} />{children}</div></div>
  if (r.status === 'verified') {
    const cites = r.claims.flatMap((c) => c.citations)
    const unique = [...new Map(cites.map((c) => [c.source_id, c])).values()]
    const saved = r.pipeline?.reason === 'saved_answer'
    return bot(<>{saved && <p className="saved-note" role="note">{r.notice}</p>}{r.answer_text}<div className="source-card"><span><Icon name="shield" size={16} /> {saved ? T(hi, 'Saved verified response', 'सहेजा गया सत्यापित उत्तर') : T(hi, 'Verified response', 'सत्यापित उत्तर')}</span>{unique.map((c) => <strong key={c.source_id}>{citationText(c)}</strong>)}<small>{T(hi, `${r.claims.length} claim(s) checked against ${unique.length} source(s)`, `${r.claims.length} दावे ${unique.length} स्रोतों से जाँचे गए`)}</small></div></>)
  }
  if (r.status === 'escalated') {
    return bot(<><Pill tone={severityTone(r.escalation?.severity)}>{label(SEVERITY, r.escalation?.severity, hi)}</Pill><p className="live-answer-text">{r.notice}</p></>, `live-answer ${r.escalation?.severity || 'urgent'}`)
  }
  if (r.status === 'abstained') return bot(<><Pill>{T(hi, 'No verified answer', 'सत्यापित उत्तर नहीं')}</Pill><p className="live-answer-text">{r.notice}</p></>, 'live-answer abstained')
  if (r.status === 'blocked') return bot(<><Pill>{T(hi, 'Not answered', 'उत्तर नहीं दिया')}</Pill><p className="live-answer-text">{r.notice}</p></>, 'live-answer blocked')
  return bot(<p className="live-answer-text">{T(hi, 'The assistant was unavailable for this question. Please ask again.', 'सहायक उस समय उपलब्ध नहीं था। कृपया फिर पूछें।')}</p>, 'live-answer abstained')
}

/* ------------------------------------------------------------------ reports */
function Reports({ hi, me, list, selected, selectedPatientId, setSelectedPatientId, header }) {
  const [printType, setPrintType] = useState(null)
  if (printType) return <PrintWorkspace type={printType} patientId={selectedPatientId} me={me} hi={hi} onBack={() => setPrintType(null)} />
  const items = [
    ['weekly', T(hi, 'Weekly care report', 'साप्ताहिक देखभाल रिपोर्ट'), T(hi, 'This week and last week · printable', 'इस सप्ताह और पिछला सप्ताह · प्रिंट करें')],
    ['doctor', T(hi, 'Doctor-visit summary', 'डॉक्टर से मिलने का सारांश'), T(hi, 'A concise one-page visit handout', 'डॉक्टर के लिए एक पृष्ठ का सारांश')],
    ['emergency', T(hi, 'Emergency info sheet', 'आपातकालीन जानकारी पत्र'), T(hi, 'One A4 page for family or responders', 'परिवार या सहायता के लिए एक A4 पृष्ठ')],
    ['qr', T(hi, 'QR “Find me” card', 'QR “मुझे ढूँढें” कार्ड'), T(hi, 'Wallet-size card · scans offline', 'बटुए के आकार का कार्ड · ऑफ़लाइन स्कैन')],
  ]
  return <>
    <WorkspaceHeader title={T(hi, 'Care reports', 'देखभाल रिपोर्ट')} subtitle={T(hi, `Summaries for ${selected.full_name}`, `${selected.full_name} का सारांश`)} {...header} />
    <PatientSelector patients={list} selectedPatientId={selectedPatientId} setSelectedPatientId={setSelectedPatientId} hi={hi} label={T(hi, 'Reports for', 'रिपोर्ट के लिए मरीज़')} />
    <div className="report-grid" data-tour="report-tools">{items.map(([type, title, sub]) => <article className="report-card" key={type}>
      <div className="report-icon"><Icon name={type === 'qr' ? 'phone' : 'report'} /></div>
      <span className="report-status">{T(hi, 'Ready to print', 'प्रिंट के लिए तैयार')}</span><h3>{title}</h3><p>{sub}</p>
      <button onClick={() => setPrintType(type)}>{T(hi, 'Open print view', 'प्रिंट दृश्य खोलें')} <Icon name="arrow" size={16} /></button>
    </article>)}</div>
  </>
}
