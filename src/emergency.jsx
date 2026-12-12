import { useEffect, useState } from 'react'
import { api } from './api'
import { useLoad } from './hooks'
import { timeAgo } from './labels'
import { Empty, ErrorNote, Icon, Skeleton, WorkspaceHeader } from './ui'

const T = (hi, en, hindi) => (hi ? hindi : en)

const REASONS = [
  ['chest_pain', 'Chest pain', 'सीने में दर्द'],
  ['stroke_signs', 'Stroke signs (face, arm, speech)', 'लकवे के लक्षण (चेहरा, हाथ, बोली)'],
  ['breathlessness', 'Breathlessness', 'साँस फूलना'],
  ['fall_fracture', 'Fall / suspected fracture', 'गिरना / हड्डी टूटने का शक'],
  ['unresponsive', 'Unresponsive', 'होश नहीं'],
  ['sugar_confusion', 'Very low or high sugar with confusion', 'बहुत कम या ज़्यादा शुगर और भ्रम'],
  ['heavy_bleeding', 'Heavy bleeding', 'बहुत ख़ून बहना'],
  ['other', 'Something else, looks very unwell', 'कुछ और, बहुत बीमार लग रहे हैं'],
]
// what the family sees for each desk step
const FAMILY_STEP = {
  ack: ['Care desk received the alert', 'केयर डेस्क को अलर्ट मिला'],
  contact: ['Desk spoke with the family', 'डेस्क ने परिवार से बात की'],
  dispatch: ['Ambulance requested', 'एम्बुलेंस बुलाई गई'],
  handover: ['Hospital informed', 'अस्पताल को जानकारी दी गई'],
  arrived: ['Reached hospital', 'अस्पताल पहुँचे'],
  visit: ['Same-day visit arranged', 'आज ही मुलाक़ात तय'],
  seen: ['Patient seen', 'मरीज़ को देखा गया'],
}
const OUTCOMES = [['reached_hospital', 'Reached hospital'], ['seen_at_home', 'Seen at home / clinic'], ['family_declined', 'Family declined transfer'], ['false_alarm', 'False alarm'], ['other', 'Other']]
const SCENARIOS = [
  ['no_answer', 'Family not answering', 'Call the second contact; request a welfare check via 112'],
  ['ambulance_delayed', 'Ambulance delayed', 'Switch to the alternate provider at 10 minutes'],
  ['family_declined', 'Family refuses transfer', 'Clinician speaks to them; document informed refusal'],
]

const clock = (s) => {
  const v = Math.max(0, Math.round(s))
  const h = Math.floor(v / 3600)
  const mm = String(Math.floor((v % 3600) / 60)).padStart(2, '0')
  const ss = String(v % 60).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}
const target = (s) => (s == null ? 'on arrival' : s < 60 ? `${s} s` : `${Math.round(s / 60)} min`)
const reasonText = (inc, hi) => (hi ? inc.reason_label_hi : inc.reason_label)

/** Re-render every second while `on` (live clocks). */
function useTick(on) {
  const [, set] = useState(0)
  useEffect(() => {
    if (!on) return undefined
    const t = setInterval(() => set((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [on])
}

/** useLoad + polling. Faster while something is open. */
function usePoll(loader, key, fastMs, slowMs, isFast) {
  const res = useLoad(() => loader().then((data) => ({ data: Array.isArray(data) ? data : [], at: Date.now() })), key)
  const fast = isFast(res.data?.data)
  const { reload } = res
  useEffect(() => {
    if (key == null) return undefined
    const t = setInterval(reload, fast ? fastMs : slowMs)
    return () => clearInterval(t)
  }, [key, fast, fastMs, slowMs, reload])
  return { ...res, items: res.data?.data, fetchedAt: res.data?.at }
}

const elapsedNow = (inc, fetchedAt) => (inc.status === 'open' ? inc.elapsed_s + (Date.now() - (fetchedAt || Date.now())) / 1000 : inc.elapsed_s)
const recent = (inc, hours) => inc && (inc.status === 'open' || Date.now() - new Date(inc.closed_at || inc.created_at).getTime() < hours * 3600e3)

function SeverityTag({ s, hi }) {
  return <span className={`em-sev ${s}`}>{s === 'red' ? T(hi, 'Red · act now', 'लाल · तुरंत') : T(hi, 'Amber · same day', 'पीला · आज ही')}</span>
}

function ReasonPicker({ value, onChange, hi, options = REASONS }) {
  return <div className="em-reasons" role="radiogroup">{options.map(([k, en, h]) =>
    <button type="button" key={k} role="radio" aria-checked={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{T(hi, en, h)}</button>)}</div>
}

/* ================================================================== family caregiver */
export function CaregiverEmergency({ hi, patientId, name, onChange }) {
  const live = usePoll(() => api.patientEmergencies(patientId), patientId && `em-${patientId}`, 5000, 30000, (d) => d?.some((i) => i.status === 'open'))
  const latest = live.items?.[0]
  const show = recent(latest, 12) ? latest : null
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  useTick(show?.status === 'open')
  const who = name || T(hi, 'the patient', 'मरीज़')

  const send = async () => {
    setBusy(true); setError(null)
    try { await api.raiseEmergency(patientId, { reason, note: note.trim() || null }); setOpen(false); setNote(''); setReason(''); live.reload(); onChange?.() } catch (e) { setError(e) } finally { setBusy(false) }
  }
  const cancel = async () => {
    setBusy(true); setError(null)
    try { await api.cancelEmergency(show.incident_id, 'raised by mistake'); live.reload(); onChange?.() } catch (e) { setError(e) } finally { setBusy(false) }
  }

  if (show) {
    const done = show.status !== 'open'
    return <section className={`panel em-family ${done ? 'done' : 'live'}`} data-tour="emergency" aria-live="polite">
      <div className="em-family-head">
        <span className="em-icon"><Icon name={done ? 'check' : 'siren'} size={22} /></span>
        <div>
          <h2>{done ? (show.status === 'cancelled' ? T(hi, 'Emergency alert cancelled', 'आपात अलर्ट रद्द') : T(hi, 'Emergency closed', 'आपात स्थिति बंद')) : T(hi, `Help is being arranged for ${who}`, `${who} के लिए मदद की व्यवस्था हो रही है`)}</h2>
          <p>{show.code} · {reasonText(show, hi)} · {done ? timeAgo(show.closed_at, hi) : clock(elapsedNow(show, live.fetchedAt))}</p>
        </div>
        {!done && <a className="em-call" href="tel:112"><Icon name="phone" size={17} /> {T(hi, 'Call 112', '112 पर कॉल')}</a>}
      </div>
      {show.status !== 'cancelled' && <ol className="em-progress">{show.steps.map((s) =>
        <li key={s.key} className={s.done_at ? 'done' : s.current ? 'now' : ''}><i />{T(hi, FAMILY_STEP[s.key][0], FAMILY_STEP[s.key][1])}</li>)}</ol>}
      <ul className="em-updates">{[...show.events].reverse().map((e, i) =>
        <li key={i}><time>{new Date(e.at).toLocaleTimeString(hi ? 'hi-IN' : undefined, { hour: '2-digit', minute: '2-digit' })}</time><p>{hi ? e.family_message_hi || e.family_message : e.family_message}</p></li>)}</ul>
      <ErrorNote error={error} />
      {show.can_cancel && <button className="em-link" disabled={busy} onClick={cancel}>{T(hi, 'Pressed by mistake? Cancel the alert', 'ग़लती से दबाया? अलर्ट रद्द करें')}</button>}
    </section>
  }

  return <section className="panel em-strip" data-tour="emergency">
    <div className="em-strip-row">
      <span className="em-icon"><Icon name="siren" size={22} /></span>
      <div><h2>{T(hi, 'Emergency?', 'आपात स्थिति?')}</h2><p>{T(hi, 'If life is in danger, call 112 first. Then alert the care desk: they arrange the ambulance, brief the hospital and keep you updated here.', 'जान को ख़तरा हो तो पहले 112 पर कॉल करें। फिर केयर डेस्क को अलर्ट करें: वे एम्बुलेंस बुलाएँगे, अस्पताल को बताएँगे और यहाँ अपडेट देंगे।')}</p></div>
      <div className="em-strip-actions">
        <a className="em-call" href="tel:112"><Icon name="phone" size={17} /> {T(hi, 'Call 112', '112 पर कॉल')}</a>
        {!open && <button className="em-raise" onClick={() => setOpen(true)}>{T(hi, 'Alert care desk', 'केयर डेस्क को अलर्ट')}</button>}
      </div>
    </div>
    {open && <div className="em-form">
      <label className="em-label">{T(hi, 'What is happening?', 'क्या हो रहा है?')}</label>
      <ReasonPicker value={reason} onChange={setReason} hi={hi} />
      <label className="em-label" htmlFor="em-note">{T(hi, 'Anything the desk should know (optional)', 'डेस्क को कुछ बताना है (वैकल्पिक)')}</label>
      <textarea id="em-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={T(hi, 'e.g. fell in the bathroom 10 minutes ago, can’t stand', 'जैसे 10 मिनट पहले बाथरूम में गिरीं, खड़ी नहीं हो पा रहीं')} />
      <ErrorNote error={error} />
      <div className="em-form-actions">
        <button className="secondary-btn" onClick={() => { setOpen(false); setError(null) }}>{T(hi, 'Back', 'वापस')}</button>
        <button className="em-raise" disabled={!reason || busy} onClick={send}>{busy ? T(hi, 'Alerting…', 'अलर्ट भेज रहे…') : T(hi, 'Alert care desk now', 'अभी अलर्ट करें')}</button>
      </div>
      <small className="em-fine">{T(hi, 'Family alerts always go as Red. The on-duty Vaidya is informed too.', 'परिवार के अलर्ट हमेशा लाल होते हैं। ड्यूटी पर वैद्य को भी सूचना जाती है।')}</small>
    </div>}
  </section>
}

/* ================================================================== Vaidya, inside the patient record */
export function VaidyaEmergency({ patientId, name }) {
  const live = usePoll(() => api.patientEmergencies(patientId), patientId && `vem-${patientId}`, 5000, 30000, (d) => d?.some((i) => i.status === 'open'))
  const latest = live.items?.[0]
  const show = recent(latest, 6) ? latest : null
  const [open, setOpen] = useState(false)
  const [severity, setSeverity] = useState('red')
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [extra, setExtra] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  useTick(show?.status === 'open')
  const run = async (fn) => { setBusy(true); setError(null); try { await fn(); live.reload() } catch (e) { setError(e) } finally { setBusy(false) } }

  if (show && !open) {
    const done = show.status !== 'open'
    return <section className={`panel em-vaidya ${done ? 'done' : 'live'}`} data-tour="escalate-emergency">
      <div className="em-family-head">
        <span className="em-icon"><Icon name={done ? 'check' : 'siren'} size={22} /></span>
        <div><h2>{done ? `Emergency ${show.status}` : 'Sent to the desk'} · {show.code}</h2>
          <p><SeverityTag s={show.severity} /> {show.reason_label} · raised by {show.raised_by_name || show.raised_by_role} · {done ? timeAgo(show.closed_at) : clock(elapsedNow(show, live.fetchedAt))}</p></div>
        {done && <button className="em-raise small" onClick={() => setOpen(true)}>Escalate again</button>}
      </div>
      {!done && <p className="em-stay"><Icon name="phone" size={16} /> Stay on the call with the family until the desk joins.</p>}
      <StepList inc={show} />
      <EventLog events={show.events} />
      {!done && <div className="em-note-row">
        <input value={extra} maxLength={1000} onChange={(e) => setExtra(e.target.value)} placeholder="Add a clinical note for the desk (e.g. BP 80/50, gave aspirin advice)" />
        <button className="secondary-btn" disabled={!extra.trim() || busy} onClick={() => run(async () => { await api.emergencyNote(show.incident_id, { text: extra }); setExtra('') })}>Add note</button>
        {show.can_cancel && <button className="em-link" disabled={busy} onClick={() => run(() => api.cancelEmergency(show.incident_id, 'cancelled by Vaidya'))}>Cancel</button>}
      </div>}
      <ErrorNote error={error} />
    </section>
  }

  if (!open) {
    return <section className="panel em-vaidya-idle" data-tour="escalate-emergency">
      <div><strong>Something serious on the call?</strong><small>Sends {name || 'this patient'} to the 24×7 desk at once, with the go-file. No approval needed.</small></div>
      <button className="em-raise" onClick={() => setOpen(true)}><Icon name="siren" size={18} /> Escalate emergency</button>
    </section>
  }

  return <section className="panel em-vaidya live" data-tour="escalate-emergency">
    <div className="panel-head"><div><span className="eyebrow">Escalate emergency</span><h2>{name || 'Patient'}</h2></div></div>
    <label className="em-label">Severity</label>
    <div className="em-sev-pick">
      <button type="button" className={severity === 'red' ? 'on red' : 'red'} onClick={() => setSeverity('red')}><strong>Red</strong><small>Act now: ambulance path</small></button>
      <button type="button" className={severity === 'amber' ? 'on amber' : 'amber'} onClick={() => setSeverity('amber')}><strong>Amber</strong><small>Same day: visit path</small></button>
    </div>
    <label className="em-label">Reason</label>
    <ReasonPicker value={reason} onChange={setReason} options={REASONS.filter(([k]) => k !== 'other')} />
    <label className="em-label" htmlFor="vem-note">What you saw or heard (optional)</label>
    <textarea id="vem-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. son reports left arm weakness since 20 min, slurred speech" />
    <ErrorNote error={error} />
    <div className="em-form-actions">
      <button className="secondary-btn" onClick={() => { setOpen(false); setError(null) }}>Back</button>
      <button className="em-raise" disabled={!reason || busy} onClick={() => run(async () => { await api.raiseEmergency(patientId, { severity, reason, note: note.trim() || null }); setOpen(false); setNote(''); setReason('') })}>{busy ? 'Sending…' : 'Send to desk now'}</button>
    </div>
  </section>
}

/** Banner on the Vaidya overview for any open incident among their patients. */
export function OpenEmergenciesBanner({ onOpen }) {
  const live = usePoll(() => api.emergencies('open'), 'vem-open', 10000, 30000, (d) => d?.length > 0)
  useTick((live.items || []).length > 0)
  if (!live.items?.length) return null
  return <div className="em-banner" role="alert">{live.items.map((i) =>
    <button key={i.incident_id} onClick={() => onOpen(i.patient_id)}><Icon name="siren" size={18} /><strong>{i.patient_name}</strong><span>{i.code} · {i.reason_label}</span><SeverityTag s={i.severity} /><b>{clock(elapsedNow(i, live.fetchedAt))}</b><Icon name="chevron" size={16} /></button>)}</div>
}

/* ================================================================== shared pieces */
function StepList({ inc, canWork, onDone, busy, hi }) {
  return <ol className="em-steps">{inc.steps.map((s) =>
    <li key={s.key} className={`${s.done_at ? 'done' : ''} ${s.current ? 'now' : ''} ${s.overdue ? 'overdue' : ''}`}>
      <i>{s.done_at ? <Icon name="check" size={14} /> : null}</i>
      <div><strong>{s.task}</strong>
        <small>{s.done_at ? `Done at ${clock(s.done_after_s)}${s.late ? ' · target missed' : ''}` : `Target ${target(s.target_s)}${s.overdue ? ' · OVERDUE' : ''}`}{s.family_message ? ' · family told' : ''}</small></div>
      {canWork && s.current && <button className="em-raise small" disabled={busy} onClick={() => onDone(s.key)}>{T(hi, 'Mark done', 'हो गया')}</button>}
    </li>)}</ol>
}

function EventLog({ events }) {
  return <details className="em-log"><summary>Log ({events.length})</summary><ul>{events.map((e, i) =>
    <li key={i} className={e.kind}><time>{new Date(e.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time>
      <span>{e.actor_role === 'system' ? 'System' : e.actor_name || e.actor_role}</span><p>{e.text}{e.family_message && <em> → family: “{e.family_message}”</em>}</p></li>)}</ul></details>
}

/* ================================================================== coordination desk (admin) */
export function EmergencyDesk({ hi, header }) {
  const [tab, setTab] = useState('open')
  const live = usePoll(() => api.emergencies(tab), `desk-${tab}`, 4000, 20000, () => tab === 'open')
  useTick(tab === 'open' && (live.items || []).length > 0)
  return <>
    <WorkspaceHeader title={T(hi, 'Emergency desk', 'आपात डेस्क')} subtitle={T(hi, '24×7 coordination: acknowledge, call the family, dispatch, hand over, follow up', '24×7 समन्वय: स्वीकार करें, परिवार को कॉल, एम्बुलेंस, अस्पताल, फ़ॉलो-अप')} {...header} />
    <div className="admin-tabs" role="tablist" data-tour="emergency-desk">{[['open', 'Open', 'खुली'], ['recent', 'Closed', 'बंद']].map(([k, en, h]) =>
      <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{T(hi, en, h)}{k === 'open' && live.items?.length && tab === 'open' ? ` (${live.items.length})` : ''}</button>)}</div>
    <ErrorNote error={live.error} onRetry={live.reload} />
    {!live.items ? <Skeleton variant="panel" /> : !live.items.length
      ? <Empty>{tab === 'open' ? T(hi, 'No open emergencies. New ones appear here within seconds, with an email to the desk.', 'कोई खुली आपात स्थिति नहीं।') : T(hi, 'No closed emergencies yet.', 'अभी कोई बंद नहीं।')}</Empty>
      : <div className="em-desk">{live.items.map((inc) => <DeskIncident key={inc.incident_id} inc={inc} fetchedAt={live.fetchedAt} hi={hi} onChange={(fresh) => live.setData((d) => ({ ...d, at: Date.now(), data: d.data.map((x) => (x.incident_id === fresh.incident_id ? fresh : x)) }))} reload={live.reload} />)}</div>}
  </>
}

function DeskIncident({ inc, fetchedAt, hi, onChange, reload }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [note, setNote] = useState('')
  const [tellFamily, setTellFamily] = useState(false)
  const [outcome, setOutcome] = useState('')
  const run = async (fn) => { setBusy(true); setError(null); try { onChange(await fn()) } catch (e) { setError(e); reload() } finally { setBusy(false) } }
  const g = inc.go_file
  const p = g?.patient || {}
  const open = inc.status === 'open'
  const elapsed = elapsedNow(inc, fetchedAt)
  const unacked = open && !inc.steps[0].done_at
  return <section className={`panel em-incident ${inc.severity} ${open ? '' : 'closed'}`}>
    <header className="em-inc-head">
      <div><span className="em-code">{inc.code}</span><SeverityTag s={inc.severity} hi={hi} /></div>
      <h2>{inc.patient_name} · {inc.reason_label}</h2>
      <p>{T(hi, 'Raised by', 'द्वारा')} {inc.raised_by_name || inc.raised_by_role} ({inc.raised_by_role === 'consultant' ? 'Vaidya' : inc.raised_by_role === 'caregiver' ? 'family' : 'desk'}) · {new Date(inc.created_at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}{inc.note ? ` · “${inc.note}”` : ''}</p>
      <b className={`em-clock ${unacked ? 'hot' : ''}`}>{clock(elapsed)}</b>
    </header>
    {inc.supervisor_paged_at && unacked && <p className="em-paged"><Icon name="alert" size={16} /> Supervisor paged: no acknowledgement in {inc.severity === 'red' ? '30 seconds' : '5 minutes'}.</p>}
    {!open && <p className="em-closed-line">{inc.status === 'cancelled' ? 'Cancelled' : `Closed: ${OUTCOMES.find(([k]) => k === inc.outcome)?.[1] || inc.outcome}`} · {timeAgo(inc.closed_at)} · total {clock(inc.elapsed_s)}</p>}
    <div className="em-inc-body">
      <div>
        <h3 className="em-h3">{T(hi, 'Steps', 'चरण')}</h3>
        <StepList inc={inc} canWork={inc.can_work} busy={busy} hi={hi} onDone={(key) => run(() => api.emergencyStep(inc.incident_id, key))} />
        {open && inc.severity === 'red' && <>
          <h3 className="em-h3">{T(hi, 'If something goes wrong', 'अगर कुछ गड़बड़ हो')}</h3>
          <div className="em-scen">{SCENARIOS.map(([k, t, d]) => <button key={k} disabled={busy} onClick={() => run(() => api.emergencyScenario(inc.incident_id, k))}><strong>{t}</strong><small>{d}</small></button>)}</div>
        </>}
      </div>
      {g && <aside className="em-go">
        <h3 className="em-h3">Go-file</h3>
        <dl>
          <dt>Patient</dt><dd>{p.full_name}{p.age_years != null ? `, ${p.age_years} y` : ''}{p.sex && p.sex !== 'not_recorded' ? `, ${p.sex}` : ''}</dd>
          {p.relevant_conditions?.length > 0 && <><dt>Conditions</dt><dd>{p.relevant_conditions.join(', ')}</dd></>}
          <dt>Medicines</dt><dd>{p.current_medicines || '—'}</dd>
          <dt>Allergies</dt><dd className={p.allergies ? 'warn' : ''}>{p.allergies || 'None recorded'}</dd>
          {p.treating_clinician && <><dt>Physician</dt><dd>{p.treating_clinician}</dd></>}
          <dt>Language</dt><dd>{p.preferred_language === 'en' ? 'English' : 'Hindi'}</dd>
        </dl>
        <h4>Family contacts</h4>
        <ul className="em-contacts">{(g.contacts || []).map((c, i) => <li key={i}><span>{c.name || 'Caregiver'} <small>{c.relationship}</small></span>{c.phone ? <a href={`tel:${c.phone}`}><Icon name="phone" size={14} /> {c.phone}</a> : <small>no phone</small>}</li>)}{!g.contacts?.length && <li><small>No contacts on file</small></li>}</ul>
        <h4>Last known location</h4>
        {g.last_location ? <p><a target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${g.last_location.lat},${g.last_location.lon}`}><Icon name="pin" size={14} /> {Number(g.last_location.lat).toFixed(5)}, {Number(g.last_location.lon).toFixed(5)}</a> <small>{timeAgo(g.last_location.recorded_at)}</small></p> : <p><small>No tracker fix. Confirm the address on the call.</small></p>}
      </aside>}
    </div>
    {open && <div className="em-desk-actions">
      <div className="em-note-row">
        <input value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder="Desk note (e.g. 108 ref 4471, ETA 12 min)" />
        <label className="em-check"><input type="checkbox" checked={tellFamily} onChange={(e) => setTellFamily(e.target.checked)} /> also send to family</label>
        <button className="secondary-btn" disabled={!note.trim() || busy} onClick={() => run(async () => { const r = await api.emergencyNote(inc.incident_id, { text: note, family_message: tellFamily ? note : null }); setNote(''); setTellFamily(false); return r })}>Add</button>
      </div>
      <div className="em-close-row">
        <select value={outcome} onChange={(e) => setOutcome(e.target.value)} aria-label="Outcome"><option value="">Close with outcome…</option>{OUTCOMES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        <button className="secondary-btn" disabled={!outcome || busy} onClick={() => run(() => api.closeEmergency(inc.incident_id, { outcome }))}>Close incident</button>
      </div>
    </div>}
    {!open && <p className="em-next">Next: 24-hour follow-up call, medicine reconciliation after discharge, incident summary to the Vaidya and physician.</p>}
    <ErrorNote error={error} />
    <EventLog events={inc.events} />
  </section>
}
