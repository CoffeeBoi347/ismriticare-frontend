import { useEffect, useState } from 'react'
import { api } from './api'
import { useLoad } from './hooks'
import { AGITATION, APPETITE, DECISIONS, ESC_STATUS, MOOD, PLAN_CATEGORIES, SEVERITY, SLEEP_QUALITY, TRIGGERS, friendlyDate, greetName, initials, label, lastDays, severityTone, timeAgo } from './labels'
import { Empty, ErrorNote, Icon, PatientSelector, Pill, Sidebar, Skeleton, WorkspaceHeader } from './ui'
import { SuccessMark, TrendChart } from './viz'

import { AssessmentSummary, PatientAssessments } from './assessments'
import { PatientVitals, VitalsSummary } from './vitals'
import { InvestigationsPanel } from './investigations'
import { ProtocolPicker } from './protocol'
import { fillHindiDose, missingDose, protocolLine } from './protocolLines'
import { DeclineCard, FindingCard, SurakshaPanel, SurakshaRules } from './safety'
import PrintWorkspace from './print'
import { GuidedTour } from './tour'
import { OpenEmergenciesBanner, VaidyaEmergency } from './emergency'
import { useGuidedTour } from './tourState'

const REVIEW_KIND = { escalation: 'Escalation', abstention: 'Unanswered question', assessment: 'Assessment change', decline: 'Slow decline', vitals: 'Vitals flag' }
const NAV = [['overview', 'home', 'Overview'], ['reviews', 'bell', 'Review queue'], ['patients', 'user', 'Patients'], ['plans', 'check', 'Care plans'], ['suraksha', 'shield', 'Suraksha rules'], ['reports', 'report', 'Reports']]

export default function ConsultantApp({ me, language, setLanguage, goHome, onSignOut, setNotifications }) {
  const [active, setActive] = useState('overview')
  const [patientId, setPatientId] = useState(null)
  const [tourOpen, setTourOpen] = useGuidedTour(me)
  const patients = useLoad(() => api.consultantPatients(), me.user_id)

  useEffect(() => {
    let last = 0
    const reloadList = patients.reload
    const onStale = () => { if (Date.now() - last > 5000) { last = Date.now(); reloadList() } }
    window.addEventListener('ismriti:patients-stale', onStale)
    return () => window.removeEventListener('ismriti:patients-stale', onStale)
  }, [patients.reload])
  const reviews = useLoad(() => api.reviews().then((page) => {
    setNotifications(page.items.map((r) => ({
      id: r.review_id,
      title: `${REVIEW_KIND[r.review_type] || 'Escalation'} · ${r.patient_name || ''}`,
      message: r.status === 'in_review' ? 'In review' : 'Waiting for your review',
      time: timeAgo(r.created_at),
    })))
    return page
  }), me.user_id)
  const dashboard = useLoad(() => api.dashboard(), me.user_id)
  const refreshAll = () => { patients.reload(); reviews.reload(); dashboard.reload() }

  const list = patients.data?.items || []
  const selectedId = list.some((p) => p.patient_id === patientId) ? patientId : list[0]?.patient_id ?? null
  const header = { profileName: me.full_name || me.email || 'Vaidya', profileRole: 'Vaidya', onTour: () => setTourOpen(true) }
  const openRecord = (id) => { setPatientId(id); setActive('record') }
  const shared = { me, header, list, patients, reviews, dashboard, refreshAll, openRecord, setActive, selectedId, setPatientId }

  let body
  if (active === 'overview') body = <Overview {...shared} />
  else if (active === 'reviews') body = <ReviewQueue {...shared} />
  else if (active === 'patients') body = <Patients {...shared} />
  else if (active === 'record') body = selectedId ? <PatientRecord key={selectedId} {...shared} patientId={selectedId} openPrintSummary={() => setActive('print-summary')} /> : <Patients {...shared} />
  else if (active === 'print-summary') body = selectedId ? <PrintWorkspace type="doctor" patientId={selectedId} me={me} hi={language === 'hi'} role="consultant" onBack={() => setActive('record')} /> : <Patients {...shared} />
  else if (active === 'plans') body = <Plans {...shared} />
  else if (active === 'suraksha') body = <SurakshaRules {...shared} />
  else body = <><WorkspaceHeader title="Reports" subtitle="PDF summaries are planned for the next milestone" {...header} /><Empty>Reports are coming soon. Use patient records and timelines for now.</Empty></>

  return <div className="workspace consultant-workspace"><Sidebar items={NAV} active={active === 'record' || active === 'print-summary' ? 'patients' : active} setActive={setActive} language={language} setLanguage={setLanguage} goHome={goHome} onSignOut={onSignOut} /><main className="workspace-main"><div className="view-anim" key={`${active}:${selectedId}`}>{body}</div></main>{tourOpen && <GuidedTour role="consultant" active={active} setActive={setActive} language={language} onClose={() => setTourOpen(false)} />}</div>
}

/* ------------------------------------------------------------------ overview */
function Overview({ me, header, list, patients, dashboard, openRecord, setActive }) {
  const d = dashboard.data
  const attention = list.filter((p) => p.open_escalations > 0).slice(0, 6)
  return <>
    <WorkspaceHeader title={`Namaste, ${greetName(me.full_name, 'Vaidya')}`} subtitle="Your patients and review queue" {...header} />
    <OpenEmergenciesBanner onOpen={openRecord} />
    <ErrorNote error={dashboard.error} onRetry={dashboard.reload} />
    <div className="consultant-stats live-stats">
      <article><span>Assigned patients</span><strong>{d?.assigned_patients ?? '–'}</strong><small>{list.filter((p) => p.open_escalations).length} need attention</small></article>
      <article><span>Open escalations</span><strong>{d?.open_escalations ?? '–'}</strong><small className={d?.emergency_escalations_open ? 'red' : ''}>{d?.emergency_escalations_open ?? 0} emergency</small></article>
      <article><span>Review queue</span><strong>{d?.open_reviews ?? '–'}</strong><small>escalations + unanswered questions</small></article>
      <article><span>Plans to approve</span><strong>{d?.pending_plan_reviews ?? '–'}</strong><small>proposed care plans</small></article>
    </div>
    <section className="panel consultant-table-panel">
      <div className="panel-head"><div><span className="eyebrow">Patient priority</span><h2>Patients needing attention</h2></div><button onClick={() => setActive('reviews')}>Open review queue</button></div>
      <ErrorNote error={patients.error} onRetry={patients.reload} />
      {patients.data && !attention.length && <Empty>No open escalations. 🎉</Empty>}
      <div className="patient-table">{attention.map((p) => <button className="patient-row" key={p.patient_id} onClick={() => openRecord(p.patient_id)}><div className="avatar">{initials(p.full_name)}</div><div><strong>{p.full_name}</strong><small>{p.age_years != null ? `${p.age_years} years` : 'Age not recorded'}</small></div><span>Last check-in: {p.last_log_on ? friendlyDate(p.last_log_on) : '—'}</span><b className="red">{p.open_escalations} open</b><Icon name="chevron" size={17} /></button>)}</div>
    </section>
  </>
}

/* ------------------------------------------------------------------ review queue */
function ReviewQueue({ header, reviews, refreshAll }) {
  const [chosen, setChosen] = useState(null)
  const items = reviews.data?.items || []
  const current = items.some((r) => r.review_id === chosen) ? chosen : items[0]?.review_id ?? null
  return <>
    <div data-tour="review-queue"><WorkspaceHeader title="Review queue" subtitle="Red flags, questions the AI couldn't answer safely, and worrying assessment changes" {...header} /></div>
    <ErrorNote error={reviews.error} onRetry={reviews.reload} />
    {reviews.data && !items.length ? <div className="panel live-center"><SuccessMark /><h2>All caught up</h2><p>Nothing is waiting for your review.</p></div> : <div className="live-review-layout">
      <div className="live-review-list">{items.map((r) => <button key={r.review_id} className={`${current === r.review_id ? 'active' : ''} sev-${r.severity || 'none'}`} onClick={() => setChosen(r.review_id)}>
        <strong>{r.patient_name}</strong>
        <span>{r.review_type !== 'escalation' ? <Pill tone="blue">{REVIEW_KIND[r.review_type]}</Pill> : <Pill tone={severityTone(r.severity)}>{label(SEVERITY, r.severity)}</Pill>}{r.status === 'in_review' && <Pill>In review</Pill>}</span>
        {r.trigger_type && <em className="live-review-trigger">{label(TRIGGERS, r.trigger_type)}</em>}
        <small>{timeAgo(r.created_at)}</small>
      </button>)}</div>
      {current ? <ReviewDetail key={current} reviewId={current} onDone={refreshAll} /> : <Skeleton variant="panel" />}
    </div>}
  </>
}

function ReviewDetail({ reviewId, onDone }) {
  const detail = useLoad(() => api.review(reviewId), reviewId)
  const [decision, setDecision] = useState('guidance_shared')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  if (detail.error && !detail.data) return <ErrorNote error={detail.error} onRetry={detail.reload} />
  if (!detail.data) return <Skeleton variant="panel" />
  const { review, escalation, source, patient_context: ctx } = detail.data

  const run = async (fn) => {
    setBusy(true); setError(null)
    try { await fn(); detail.reload(); onDone() } catch (err) { setError(err) } finally { setBusy(false) }
  }
  return <section className="panel live-review-detail">
    <div className="panel-head"><div><span className="eyebrow">{REVIEW_KIND[review.review_type] || 'Escalation'}</span><h2>{review.patient_name}</h2></div>{escalation && <Pill tone={severityTone(escalation.severity)}>{label(SEVERITY, escalation.severity)}</Pill>}</div>
    {escalation && <p className="live-meta">Trigger: <b>{label(TRIGGERS, escalation.trigger_type)}</b> · Status: <b>{label(ESC_STATUS, escalation.status)}</b> · Rules: {escalation.rule_ids?.join(', ')}</p>}
    {review.source_type === 'assistant_message' && source && <blockquote className="live-quote">“{source.body}”<small>Caregiver question · {timeAgo(source.created_at)}</small></blockquote>}
    {review.source_type === 'daily_log' && source && <LogSummary log={source} />}
    {review.source_type === 'assessment' && source && <AssessmentSummary a={{ ...source, assessment_id: source.id }} />}
    {review.source_type === 'vitals' && source && <VitalsSummary r={source} />}
    {review.review_type === 'decline' && <DeclineCard patientId={review.patient_id} audience="vaidya" name={review.patient_name?.split(' ')[0]} />}
    <h3 className="live-h3">Recent observations ({ctx.window_days} days)</h3>
    {ctx.recent_observations?.length ? <table className="live-table"><thead><tr><th>Date</th><th>Sleep</th><th>Mood</th><th>Appetite</th><th>Agitation</th><th>Fall</th></tr></thead><tbody>{ctx.recent_observations.map((o) => <tr key={o.observed_on}><td>{o.observed_on}</td><td>{o.sleep_minutes != null ? `${(o.sleep_minutes / 60).toFixed(1)}h` : label(SLEEP_QUALITY, o.sleep_quality)}</td><td>{label(MOOD, o.mood)}</td><td>{label(APPETITE, o.appetite)}</td><td>{label(AGITATION, o.agitation)}</td><td>{o.fall ? '⚠ yes' : o.fall === false ? 'no' : '—'}</td></tr>)}</tbody></table> : <Empty>No check-ins in this window.</Empty>}
    <ErrorNote error={error} />
    {review.status === 'resolved' ? <div className="live-note">Resolved: <b>{DECISIONS[review.decision] || review.decision}</b>{review.note ? ` — ${review.note}` : ''}</div> : <div className="live-decision">
      {escalation?.status === 'open' && <button className="secondary-btn" disabled={busy} onClick={() => run(() => api.acknowledge(escalation.escalation_id, null))}>Acknowledge (I'm on it)</button>}
      <label>Decision<select value={decision} onChange={(e) => setDecision(e.target.value)}>{Object.entries(DECISIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Note for the record<textarea value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} placeholder="What you advised the family, follow-up plans…" /></label>
      <button className="primary-btn" disabled={busy} onClick={() => run(() => api.decide(review.review_id, decision, note.trim() || null))}>Record decision & close <Icon name="check" size={17} /></button>
    </div>}
  </section>
}

function LogSummary({ log }) {
  const falls = log.falls || {}
  const d = falls.incident_details || {}
  const yn = (v) => (v === true ? 'yes' : v === false ? 'no' : 'unsure')
  return <div className="live-log-summary">
    <strong>Daily check-in · {log.observed_on}</strong>
    <span>Sleep: {log.sleep?.duration_minutes != null ? `${(log.sleep.duration_minutes / 60).toFixed(1)}h, ` : ''}{label(SLEEP_QUALITY, log.sleep?.quality)} · Mood: {label(MOOD, log.mood)} · Appetite: {label(APPETITE, log.appetite)} · Agitation: {label(AGITATION, log.agitation)}</span>
    {falls.occurred && <span className="live-text-red">Fall — head struck: {yn(d.head_struck)}, lost consciousness: {yn(d.lost_consciousness)}, visible injury: {yn(d.injury_visible)}, able to get up: {yn(d.able_to_get_up)}</span>}
    {log.note && <small>Note: {log.note}</small>}
  </div>
}

/* ------------------------------------------------------------------ patients */
function Patients({ header, list, patients, openRecord }) {
  return <>
    <div data-tour="patient-list"><WorkspaceHeader title="Assigned patients" subtitle={`${list.length} patient(s) under your supervision`} {...header} /></div>
    <ErrorNote error={patients.error} onRetry={patients.reload} />
    {patients.loading && !patients.data && <Skeleton variant="panel" />}
    {patients.data && !list.length && <Empty>No patients assigned yet. Caregivers assign a Vaidya from their Care profiles page.</Empty>}
    <div className="consultant-list">{list.map((p) => <article className="consultant-patient" key={p.patient_id}><div className="avatar">{initials(p.full_name)}</div><div><h3>{p.full_name}</h3><p>{p.age_years != null ? `${p.age_years} years` : 'Age not recorded'} • last check-in {p.last_log_on ? friendlyDate(p.last_log_on) : '—'}{p.open_escalations ? ` • ${p.open_escalations} open` : ''}</p></div><button onClick={() => openRecord(p.patient_id)}>Open record <Icon name="arrow" size={16} /></button></article>)}</div>
  </>
}

function PatientRecord({ header, patientId, setActive, setPatientId, refreshAll, openPrintSummary }) {
  const patient = useLoad(() => api.getPatient(patientId), patientId)
  const days = lastDays(14)
  const logs = useLoad(() => api.listLogs(patientId, { from: days[0], limit: 31 }), patientId)
  const plans = useLoad(() => api.carePlans(patientId, 'current'), patientId)
  const escalations = useLoad(() => api.escalations(patientId, { limit: 20 }), patientId)
  const [resolving, setResolving] = useState(null)
  const [outcome, setOutcome] = useState('guidance_shared')
  const [note, setNote] = useState('')
  const [error, setError] = useState(null)
  const p = patient.data

  const act = async (fn) => {
    setError(null)
    try { await fn(); escalations.reload(); refreshAll(); setResolving(null); setNote('') } catch (err) { setError(err) }
  }
  const row = (k, v) => v ? <div className="live-kv" key={k}><span>{k}</span><p>{v}</p></div> : null

  return <>
    <WorkspaceHeader title={p?.full_name || 'Patient record'} subtitle={p ? `${p.age_years != null ? `${p.age_years} years` : 'Age not recorded'} • ${p.sex.replace('_', ' ')}` : ''} {...header} />
    <ErrorNote error={patient.error || error} onRetry={patient.error ? patient.reload : undefined} />
    <div className="live-actions"><button className="secondary-btn" onClick={() => setActive('patients')}>← All patients</button><button className="secondary-btn" data-tour="doctor-summary" onClick={openPrintSummary}><Icon name="report" size={16} /> Print summary</button><button className="primary-btn" onClick={() => { setPatientId(patientId); setActive('plans') }}>Care plans <Icon name="arrow" size={16} /></button></div>
    {p && <VaidyaEmergency patientId={patientId} name={p.full_name?.split(' ')[0]} />}
    <section className="panel live-section" data-tour="vaidya-trend">
      <span className="eyebrow">Last 14 days</span>
      {!logs.data ? <Skeleton variant="chart" /> : logs.data.items.length
        ? <TrendChart days={days} logs={logs.data.items} escalations={escalations.data?.items || []} planApprovedAt={plans.data?.[0]?.approved_at} />
        : <Empty>No check-ins in the last two weeks.</Empty>}
    </section>
    <DeclineCard patientId={patientId} audience="vaidya" name={p?.full_name?.split(' ')[0]} />
    <div data-tour="record-assessments"><PatientAssessments patientId={patientId} /></div>
    <PatientVitals patientId={patientId} />
    <InvestigationsPanel patientId={patientId} audience="vaidya" name={p?.full_name?.split(' ')[0]} />
    <SurakshaPanel patientId={patientId} audience="vaidya" hi={false} name={p?.full_name?.split(' ')[0]} onOpenRules={() => setActive('suraksha')} />
    <div className="live-record">
      <section className="panel live-section" data-tour="record-profile">
        <span className="eyebrow">Profile</span>
        {!p ? <Skeleton variant="panel" /> : <>
          {row('Conditions', p.conditions.join(', '))}
          {row('Current medicines', p.current_medicines)}
          {row('Allergies', p.allergies)}
          {row('Current treatment', p.current_treatment)}
          {row('History', p.medical_history)}
          {row('Treating clinician', p.treating_clinician)}
          {row('Notes', p.notes)}
        </>}
      </section>
      <section className="panel live-section">
        <span className="eyebrow">Escalations</span>
        {escalations.data && !escalations.data.items.length && <Empty>None.</Empty>}
        <div className="alert-list">{(escalations.data?.items || []).map((e) => <article key={e.escalation_id} className={`live-alert ${e.severity}`}>
          <div className="live-alert-head"><Pill tone={severityTone(e.severity)}>{label(SEVERITY, e.severity)}</Pill><Pill>{label(ESC_STATUS, e.status)}</Pill><time>{timeAgo(e.created_at)}</time></div>
          <h4 className="live-alert-title">{label(TRIGGERS, e.trigger_type)}</h4>
          <p>From {e.source === 'daily_log' ? 'a daily check-in' : 'an assistant question'}{e.outcome_code ? ` · outcome: ${DECISIONS[e.outcome_code] || e.outcome_code}` : ''}</p>
          {e.permitted_actions.length > 0 && resolving !== e.escalation_id && <div className="live-actions">
            {e.permitted_actions.includes('acknowledge') && <button className="secondary-btn" onClick={() => act(() => api.acknowledge(e.escalation_id, null))}>Acknowledge</button>}
            <button className="primary-btn" onClick={() => setResolving(e.escalation_id)}>Resolve…</button>
          </div>}
          {resolving === e.escalation_id && <div className="live-decision">
            <label>Outcome<select value={outcome} onChange={(ev) => setOutcome(ev.target.value)}>{Object.entries(DECISIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label>Note<textarea value={note} maxLength={2000} onChange={(ev) => setNote(ev.target.value)} /></label>
            <div className="live-actions"><button className="secondary-btn" onClick={() => setResolving(null)}>Cancel</button><button className="primary-btn" onClick={() => act(() => api.resolve(e.escalation_id, outcome, note.trim() || null))}>Resolve</button></div>
          </div>}
        </article>)}</div>
      </section>
    </div>
    <section className="panel live-section">
      <span className="eyebrow">Daily check-ins (last 14 days)</span>
      {logs.data && !logs.data.items.length && <Empty>No check-ins yet.</Empty>}
      {(logs.data?.items || []).map((l) => <LogSummary key={l.log_id} log={l} />)}
    </section>
  </>
}

/* ------------------------------------------------------------------ care plans */
const blankRec = () => ({ category: 'routine', text_en: '', text_hi: '' })

function Plans({ header, list, selectedId, setPatientId, refreshAll }) {
  const current = useLoad(() => api.carePlans(selectedId, 'current'), selectedId)
  const proposed = useLoad(() => api.carePlans(selectedId, 'proposed'), selectedId)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState(null)
  const [rejecting, setRejecting] = useState(null)
  const [reason, setReason] = useState('')
  const reload = () => { current.reload(); proposed.reload(); refreshAll() }
  const act = async (fn) => {
    setError(null)
    try { await fn(); reload(); setRejecting(null); setReason('') } catch (err) { setError(err) }
  }
  if (!list.length) return <><WorkspaceHeader title="Care plans" subtitle="" {...header} /><Empty>No assigned patients yet.</Empty></>
  const name = list.find((p) => p.patient_id === selectedId)?.full_name

  return <>
    <WorkspaceHeader title="Care plans" subtitle={`${name} • caregivers only ever see the approved plan`} {...header} />
    <PatientSelector patients={list} selectedPatientId={selectedId} setSelectedPatientId={setPatientId} hi={false} label="CARE PLAN FOR" />
    <ErrorNote error={error || current.error || proposed.error} />
    <div className="live-actions"><button className="primary-btn" data-tour="new-plan" onClick={() => setCreating(true)} disabled={creating}><Icon name="plus" size={16} /> New plan</button></div>
    {creating && <PlanForm key={selectedId} patientId={selectedId} basedOn={current.data?.[0]?.plan_id} onCancel={() => setCreating(false)} onCreated={() => { setCreating(false); reload() }} />}
    <div className="live-record" data-tour="care-plan-approval">
      <section className="panel live-section">
        <span className="eyebrow">Proposed — needs approval</span>
        {proposed.data && !proposed.data.length && <Empty>No proposed plans.</Empty>}
        {(proposed.data || []).map((plan) => <article key={plan.plan_id} className="plan-details live-plan">
          <PlanBody plan={plan} />
          {rejecting === plan.plan_id
            ? <div className="live-decision"><label>Reason<textarea value={reason} onChange={(e) => setReason(e.target.value)} /></label><div className="live-actions"><button className="secondary-btn" onClick={() => setRejecting(null)}>Cancel</button><button className="reject-btn" disabled={!reason.trim()} onClick={() => act(() => api.rejectPlan(plan.plan_id, plan.version, reason.trim()))}>Reject plan</button></div></div>
            : <div className="plan-actions"><button className="reject-btn" onClick={() => setRejecting(plan.plan_id)}>Reject</button><button className="primary-btn" onClick={() => act(() => api.approvePlan(plan.plan_id, plan.version, null))}>Approve plan <Icon name="check" size={18} /></button></div>}
        </article>)}
      </section>
      <section className="panel live-section">
        <span className="eyebrow">Current — visible to caregivers</span>
        {current.data && !current.data.length && <Empty>No approved plan yet.</Empty>}
        {(current.data || []).map((plan) => <article key={plan.plan_id} className="plan-details live-plan"><PlanBody plan={plan} /><small className="live-meta">Approved {timeAgo(plan.approved_at)} · v{plan.version}</small></article>)}
      </section>
    </div>
  </>
}

function PlanBody({ plan }) {
  return <>
    <h3 className="live-h3">{plan.title}</h3>
    <p>{plan.summary}</p>
    <ul className="live-recs">{plan.recommendations.map((r, i) => <li key={i}><Pill tone="green">{PLAN_CATEGORIES[r.category] || r.category}</Pill><span>{r.text_en}{r.text_hi && <small>{r.text_hi}</small>}</span></li>)}</ul>
    {plan.rationale && <small className="live-meta">Rationale: {plan.rationale}</small>}
  </>
}

function PlanForm({ patientId, basedOn, onCancel, onCreated }) {
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [rationale, setRationale] = useState('')
  const [recs, setRecs] = useState([blankRec()])
  const [sourceRefs, setSourceRefs] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [ai, setAi] = useState(null)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiError, setAiError] = useState(null)
  const [warnings, setWarnings] = useState(null)
  const [ack, setAck] = useState(false)
  const [showProtocol, setShowProtocol] = useState(false)
  const added = new Set(recs.map((r) => r.protocolItem).filter(Boolean))
  const addFromProtocol = (it) => {
    setAck(false)
    setRecs((rs) => {
      const blank = rs.length === 1 && !rs[0].text_en.trim() && !rs[0].text_hi.trim()
      return blank ? [protocolLine(it)] : [...rs, protocolLine(it)]
    })
  }
  const setRec = (i, k, v) => { setAck(false); setRecs((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r))) }
  const planText = () => [title, summary, ...recs.flatMap((r) => [r.text_en, r.text_hi])].filter((x) => x && x.trim()).join(' | ')
  const involving = (fs, where) => (fs || []).filter((f) => f.herb_in === where || f.drug_in === where)
  const serious = involving(warnings, 'query').filter((f) => f.severity !== 'low')

  const draftWithAI = async () => {
    setAiBusy(true); setAiError(null)
    try {
      const d = await api.aiDraftCarePlan(patientId)
      setAi(d); setTitle(d.title); setSummary(d.summary); setRationale(d.rationale); setSourceRefs(d.source_refs || [])
      setRecs(d.recommendations.map((r) => ({ category: r.category, text_en: r.text_en, text_hi: r.text_hi || '', citations: r.citations || [] })))
      setWarnings((d.suraksha || []).map((f) => ({ ...f, herb_in: f.herb_in === 'draft' ? 'query' : f.herb_in, drug_in: f.drug_in === 'draft' ? 'query' : f.drug_in })))
      setAck(false)
    } catch (err) { setAiError(err) } finally { setAiBusy(false) }
  }

  const submit = async (event) => {
    event.preventDefault()
    const noDose = missingDose(recs)
    if (noDose.length) { setError(new Error(`Write the dose and timing for: ${noDose.map((r) => r.text_en.split(' (')[0]).join(', ')}.`)); return }
    setBusy(true); setError(null)
    try {
      const check = await api.surakshaCheck(planText(), patientId)
      setWarnings(check.findings)
      if (involving(check.findings, 'query').some((f) => f.severity !== 'low') && !ack) { setBusy(false); return }
      await api.createCarePlan(patientId, {
        title: title.trim(), summary: summary.trim(), rationale: rationale.trim() || null,
        recommendations: recs.map(fillHindiDose).filter((r) => r.text_en.trim() || r.text_hi.trim()).map((r) => ({ category: r.category, text_en: r.text_en.trim() || null, text_hi: r.text_hi.trim() || null })),
        source_refs: sourceRefs, based_on_plan_id: basedOn || null, submit: true,
      })
      onCreated()
    } catch (err) { setError(err) } finally { setBusy(false) }
  }
  const ctx = ai?.context || {}
  return <form className="panel profile-section" onSubmit={submit}>
    <div className="profile-section-heading"><div><span className="eyebrow">New care plan</span><h2>Propose a plan</h2></div>
      <div className="plan-head-actions"><button type="button" className="secondary-btn pr-open" aria-expanded={showProtocol} onClick={() => setShowProtocol((v) => !v)}><Icon name="flask" size={17} />Add from protocol <span className="pr-hi">· प्रोटोकॉल से जोड़ें</span></button>
      <button type="button" className="ai-btn" disabled={aiBusy} onClick={draftWithAI}><Icon name="chat" size={17} />{aiBusy ? 'AyurParam is drafting…' : ai ? 'Draft again with AyurParam' : 'Draft with AyurParam'}</button></div></div>
    <div className="live-note">AyurParam never suggests medicines or doses. Medicines come from the clinic protocol, and you write the dose and timing. Approved plans are shown to caregivers as-is.</div>
    {showProtocol && <ProtocolPicker added={added} onAdd={addFromProtocol} onClose={() => setShowProtocol(false)} />}
    {aiBusy && <div className="ai-working" role="status"><span className="live-spinner" />Reading the Prakriti, ADL, memory screen and the last 14 days of check-ins, then checking every suggestion against its source. This takes up to a minute on the AI laptop.</div>}
    <ErrorNote error={aiError} />
    {ai && <div className={`ai-notice ${ai.saved ? 'saved' : ''}`}>
      <p><b>{ai.saved ? `AyurParam is offline, so this is the last draft (${timeAgo(ai.generated_at)}).` : `Drafted by AyurParam just now.`}</b>{' '}
        {ai.recommendations.length} suggestions, each checked against a cited passage{ai.dropped ? `; ${ai.dropped} unsupported or unsafe sentence${ai.dropped === 1 ? ' was' : 's were'} removed` : ''}. Edit anything; nothing reaches the family until a Vaidya approves it.</p>
      <div className="ai-ctx">{ctx.prakriti?.label && <Pill tone="green">{ctx.prakriti.label}</Pill>}{ctx.adl && <Pill tone="gold">ADL {ctx.adl.score}/{ctx.adl.max}</Pill>}{ctx.cognitive && <Pill tone="blue">Memory screen {ctx.cognitive.score}/{ctx.cognitive.max}</Pill>}{ctx.recent?.sleep_avg_h && <Pill>Sleep {ctx.recent.sleep_avg_h} h avg</Pill>}{ctx.recent?.poor_nights > 0 && <Pill>{ctx.recent.poor_nights} poor nights</Pill>}{ctx.recent?.appetite_low_days > 0 && <Pill>Low appetite {ctx.recent.appetite_low_days} days</Pill>}{ctx.decline?.length > 0 && <Pill tone="red">Slow decline: {ctx.decline.join(', ').replaceAll('_', ' ')}</Pill>}</div>
    </div>}
    <div className="profile-fields">
      <label className="profile-wide">Title<input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={150} placeholder="Evening routine for better sleep" /></label>
      <label className="profile-wide">Summary<textarea value={summary} onChange={(e) => setSummary(e.target.value)} required maxLength={2000} /></label>
      {recs.map((r, i) => <div className="profile-wide live-rec-row" key={i}>
        <select value={r.category} onChange={(e) => setRec(i, 'category', e.target.value)} aria-label="Category">{Object.entries(PLAN_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input value={r.text_en} onChange={(e) => setRec(i, 'text_en', e.target.value)} maxLength={500} placeholder="Recommendation (English)" className={r.protocolItem && /Dose and timing:\s*$/.test(r.text_en) ? 'needs-dose' : ''} autoFocus={!!r.protocolItem && i === recs.length - 1} />
        <input value={r.text_hi} onChange={(e) => setRec(i, 'text_hi', e.target.value)} maxLength={500} placeholder="सुझाव (हिन्दी)" />
        <button type="button" className="secondary-btn" onClick={() => setRecs((rs) => rs.filter((_, j) => j !== i))} disabled={recs.length === 1} aria-label="Remove"><Icon name="trash" size={16} /></button>
        {r.citations?.length > 0 && <small className="ai-cite">Source: {r.citations.map((c) => [c.work, c.section].filter(Boolean).join(' — ')).join('; ')}</small>}
      </div>)}
      <button type="button" className="secondary-btn" onClick={() => setRecs((rs) => [...rs, blankRec()])}><Icon name="plus" size={16} /> Add recommendation</button>
      <label className="profile-wide">Rationale (Vaidya-only)<textarea value={rationale} onChange={(e) => setRationale(e.target.value)} maxLength={4000} /></label>
    </div>
    {warnings && involving(warnings, 'query').length > 0 && <div className="sk-plan-warn">
      <h3><Icon name="shield" size={18} /> Suraksha: this plan clashes with the patient's medicines</h3>
      {involving(warnings, 'query').map((f) => <FindingCard key={f.rule_id} f={f} hi={false} queryLabel="this plan" />)}
      {serious.length > 0 && <label className="sk-ack"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} /> I've reviewed these warnings and the plan accounts for them</label>}
    </div>}
    {warnings && !involving(warnings, 'query').length && <p className="sk-clear"><Icon name="check" size={16} />Suraksha: no known clash between this plan and the patient's medicines.</p>}
    <ErrorNote error={error} />
    <div className="profile-save-row"><button type="button" className="secondary-btn" onClick={onCancel}>Cancel</button><button className="primary-btn" type="submit" disabled={busy || (serious.length > 0 && !ack)}>{busy ? 'Checking and submitting…' : 'Submit for approval'}</button></div>
  </form>
}
