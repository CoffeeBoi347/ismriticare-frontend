// Counselling for caregivers by verified psychologists / psychotherapists.
// Caregiver: ask for a session (optionally sharing the latest burnout check) and see its status.
// Counsellor: a small workspace with the caregivers matched to them. Admin: match requests to counsellors.
import { useState } from 'react'
import { api } from './api'
import { useLoad } from './hooks'
import { proTitle, timeAgo } from './labels'
import { Empty, ErrorNote, Icon, Pill, Sidebar, Skeleton, WorkspaceHeader } from './ui'
import { GuidedTour } from './tour'
import { useGuidedTour } from './tourState'

const T = (hi, en, hindi) => (hi ? hindi : en)
const STATUS = {
  open: ['gold', 'Finding a counsellor', 'काउंसलर ढूँढा जा रहा है'],
  assigned: ['blue', 'Counsellor matched', 'काउंसलर तय हो गए'],
  scheduled: ['green', 'Session booked', 'सत्र तय'],
  completed: ['green', 'Completed', 'पूरा हुआ'],
  cancelled: ['red', 'Cancelled', 'रद्द'],
}
const MODES = { phone: ['Phone call', 'फ़ोन कॉल'], video: ['Video call', 'वीडियो कॉल'], in_person: ['In person', 'आमने-सामने'] }
const BURNOUT = { low: ['Low burden', 'कम बोझ'], mild_moderate: ['Mild to moderate burden', 'हल्का से मध्यम बोझ'], high: ['High burden', 'ज़्यादा बोझ'] }
const when = (iso, hi) => new Date(iso).toLocaleString(hi ? 'hi-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const pair = (p, hi) => T(hi, p[0], p[1])

function StatusPill({ s, hi }) {
  const [tone, en, h] = STATUS[s] || ['gold', s, s]
  return <Pill tone={tone}>{T(hi, en, h)}</Pill>
}

/* ------------------------------------------------------------------ caregiver */
export function CounsellingCard({ hi }) {
  const mine = useLoad(() => api.myCounselling().catch(() => []), 'counselling')
  const [open, setOpen] = useState(false)
  const active = mine.data?.find((r) => ['open', 'assigned', 'scheduled'].includes(r.status))
  const last = mine.data?.[0]
  return <section className="panel cs-card" data-tour="counselling">
    <div className="cs-head">
      <span className="as-icon"><Icon name="chat" /></span>
      <div><h3>{T(hi, 'Talk to a counsellor', 'काउंसलर से बात करें')}</h3>
        <p>{T(hi, 'Caring for someone with memory loss is hard. A verified psychologist can talk with you, by phone or video, in Hindi or English.', 'याददाश्त की बीमारी वाले की देखभाल कठिन है। एक प्रमाणित मनोवैज्ञानिक फ़ोन या वीडियो पर, हिंदी या अंग्रेज़ी में आपसे बात कर सकते हैं।')}</p></div>
    </div>
    {!mine.data ? <Skeleton /> : active ? <ActiveRequest r={active} hi={hi} onChange={mine.reload} />
      : open ? <AskForm hi={hi} onCancel={() => setOpen(false)} onDone={() => { setOpen(false); mine.reload() }} />
        : <div className="live-actions">
          <button className="primary-btn" onClick={() => setOpen(true)}>{T(hi, 'Ask for a session', 'सत्र के लिए कहें')}</button>
          {last?.status === 'completed' && <small className="cs-fine">{T(hi, `Last session ${timeAgo(last.updated_at, hi)}`, `पिछला सत्र ${timeAgo(last.updated_at, hi)}`)}</small>}
        </div>}
    <p className="cs-fine"><Icon name="shield" size={14} /> {T(hi, 'Only the counsellor matched with you sees your request. Your burnout result is shared only if you tick the box. In a crisis, call Tele-MANAS 14416 any time.', 'आपका अनुरोध सिर्फ़ आपके काउंसलर देखते हैं। बर्नआउट नतीजा सिर्फ़ तब साझा होगा जब आप बॉक्स चुनें। संकट में कभी भी टेली-मानस 14416 पर कॉल करें।')}</p>
  </section>
}

function ActiveRequest({ r, hi, onChange }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const cancel = async () => { setBusy(true); setError(null); try { await api.cancelCounselling(r.request_id); onChange() } catch (e) { setError(e) } finally { setBusy(false) } }
  return <div className="cs-active">
    <div className="cs-status"><StatusPill s={r.status} hi={hi} /><small>{T(hi, 'Asked', 'अनुरोध')} {timeAgo(r.created_at, hi)}</small></div>
    {r.status === 'open' && <p>{T(hi, 'We are matching you with a counsellor who speaks your language. They will call you at the time you chose.', 'हम आपकी भाषा बोलने वाले काउंसलर से आपको जोड़ रहे हैं। वे आपके चुने समय पर कॉल करेंगे।')}</p>}
    {r.counsellor && <p className="cs-who"><b>{r.counsellor.full_name}</b> · {proTitle(r.counsellor.qualification, hi)}{r.counsellor.qualification ? ` (${r.counsellor.qualification})` : ''}</p>}
    {r.status === 'assigned' && <p>{T(hi, 'Your counsellor will contact you to fix a time.', 'आपके काउंसलर समय तय करने के लिए संपर्क करेंगे।')}</p>}
    {r.status === 'scheduled' && r.scheduled_at && <p className="cs-when"><Icon name="calendar" size={18} /> {when(r.scheduled_at, hi)} · {pair(MODES[r.preferred_mode], hi)}</p>}
    <ErrorNote error={error} />
    <button className="text-btn" disabled={busy} onClick={cancel}>{T(hi, 'Cancel request', 'अनुरोध रद्द करें')}</button>
  </div>
}

function AskForm({ hi, onCancel, onDone }) {
  const [f, setF] = useState({ reason: '', preferred_language: hi ? 'hi' : 'en', preferred_mode: 'phone', preferred_times: '', contact_phone: '', share_burnout: true })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError(null)
    try {
      await api.askCounselling({ ...f, reason: f.reason.trim() || null, preferred_times: f.preferred_times.trim() || null, contact_phone: f.contact_phone.trim() || null })
      onDone()
    } catch (err) { setError(err) } finally { setBusy(false) }
  }
  return <form className="cs-form" onSubmit={submit}>
    <label>{T(hi, 'What would you like to talk about?', 'आप किस बारे में बात करना चाहेंगे?')} <small>{T(hi, 'Optional', 'वैकल्पिक')}</small>
      <textarea value={f.reason} onChange={set('reason')} maxLength={1000} placeholder={T(hi, 'e.g. I feel exhausted and guilty when I lose my temper', 'जैसे: मैं थक जाती हूँ और ग़ुस्सा होने पर अपराधबोध होता है')} /></label>
    <div className="cs-row">
      <label>{T(hi, 'Language', 'भाषा')}<select value={f.preferred_language} onChange={set('preferred_language')}><option value="hi">हिन्दी</option><option value="en">English</option></select></label>
      <label>{T(hi, 'How', 'कैसे')}<select value={f.preferred_mode} onChange={set('preferred_mode')}>{Object.entries(MODES).map(([k, v]) => <option key={k} value={k}>{pair(v, hi)}</option>)}</select></label>
    </div>
    <div className="cs-row">
      <label>{T(hi, 'Good times to call', 'कॉल का सही समय')}<input value={f.preferred_times} onChange={set('preferred_times')} maxLength={200} placeholder={T(hi, 'e.g. weekdays after 8 pm', 'जैसे: सोम-शुक्र रात 8 के बाद')} /></label>
      <label>{T(hi, 'Phone', 'फ़ोन')}<input type="tel" inputMode="tel" value={f.contact_phone} onChange={set('contact_phone')} placeholder={T(hi, 'Your profile number if empty', 'खाली हो तो प्रोफ़ाइल वाला नंबर')} /></label>
    </div>
    <label className="cs-check"><input type="checkbox" checked={f.share_burnout} onChange={set('share_burnout')} />
      <span>{T(hi, 'Share my latest “How are you holding up?” result with the counsellor (score and level only, not the answers)', 'मेरा पिछला “आप कैसे हैं?” नतीजा काउंसलर से साझा करें (सिर्फ़ स्कोर और स्तर, जवाब नहीं)')}</span></label>
    <ErrorNote error={error} />
    <div className="live-actions"><button type="button" className="secondary-btn" onClick={onCancel}>{T(hi, 'Cancel', 'रद्द करें')}</button>
      <button className="primary-btn" disabled={busy}>{busy ? T(hi, 'Sending…', 'भेजा जा रहा है…') : T(hi, 'Send request', 'अनुरोध भेजें')}</button></div>
  </form>
}

/* ------------------------------------------------------------------ counsellor workspace */
export default function CounsellorApp({ me, language, setLanguage, goHome, onSignOut }) {
  const hi = language === 'hi'
  const [active, setActive] = useState('sessions')
  const reqs = useLoad(() => api.counsellorRequests(), me.user_id)
  const app = useLoad(() => api.myApplication().catch(() => null), `app:${me.user_id}`)
  const [tourOpen, setTourOpen] = useGuidedTour(me)
  const items = reqs.data || []
  const upcoming = items.filter((r) => ['assigned', 'scheduled'].includes(r.status))
  const past = items.filter((r) => !['assigned', 'scheduled'].includes(r.status))
  const header = { profileName: me.full_name || me.email, profileRole: proTitle(app.data?.qualification, hi), onTour: () => setTourOpen(true) }
  return <div className="workspace"><Sidebar items={[['sessions', 'chat', T(hi, 'Caregivers', 'देखभालकर्ता')]]} active={active} setActive={setActive} language={language} setLanguage={setLanguage} goHome={goHome} onSignOut={onSignOut} />
    <main className="workspace-main">
      <WorkspaceHeader title={T(hi, 'Caregivers matched with you', 'आपसे जुड़े देखभालकर्ता')} subtitle={T(hi, 'Family caregivers of people with dementia. You see what they chose to share, never patient records.', 'डिमेंशिया मरीज़ों के परिवार वाले। आपको सिर्फ़ वही दिखता है जो उन्होंने साझा किया, मरीज़ का रिकॉर्ड नहीं।')} {...header} />
      <ErrorNote error={reqs.error} onRetry={reqs.reload} />
      <div data-tour="counsellor-sessions">
      {!reqs.data ? <Skeleton variant="panel" /> : !items.length ? <Empty>{T(hi, 'No caregivers yet. The iSmritiCare team will match caregivers who ask for counselling with you.', 'अभी कोई नहीं। काउंसलिंग माँगने वाले देखभालकर्ताओं को iSmritiCare टीम आपसे जोड़ेगी।')}</Empty> : <>
        <h2 className="as-group">{T(hi, `To schedule or upcoming (${upcoming.length})`, `तय करने हैं या आने वाले (${upcoming.length})`)}</h2>
        <div className="cs-list">{upcoming.map((r) => <SessionCard key={r.request_id} r={r} hi={hi} onChange={reqs.reload} />)}</div>
        {past.length > 0 && <><h2 className="as-group">{T(hi, 'Past', 'पिछले')}</h2><div className="cs-list">{past.map((r) => <SessionCard key={r.request_id} r={r} hi={hi} onChange={reqs.reload} />)}</div></>}
      </>}
      </div>
    </main>
    {tourOpen && <GuidedTour role="counsellor" active={active} setActive={setActive} language={language} onClose={() => setTourOpen(false)} />}
  </div>
}

const localInput = (iso) => { if (!iso) return ''; const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16) }

function SessionCard({ r, hi, onChange }) {
  const [at, setAt] = useState(localInput(r.scheduled_at))
  const [note, setNote] = useState(r.counsellor_note || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const save = async (body) => { setBusy(true); setError(null); try { await api.updateSession(r.request_id, body); onChange() } catch (e) { setError(e) } finally { setBusy(false) } }
  const closed = ['completed', 'cancelled'].includes(r.status)
  return <section className="panel cs-session">
    <div className="admin-app-head"><div className="avatar">{(r.caregiver_name || '?').slice(0, 1)}</div>
      <div><h3>{r.caregiver_name || T(hi, 'Caregiver', 'देखभालकर्ता')}</h3><small>{T(hi, 'asked', 'अनुरोध')} {timeAgo(r.created_at, hi)}</small></div><StatusPill s={r.status} hi={hi} /></div>
    <dl className="admin-kv">
      {r.reason && <div><dt>{T(hi, 'In their words', 'उनके शब्दों में')}</dt><dd>“{r.reason}”</dd></div>}
      <div><dt>{T(hi, 'Prefers', 'पसंद')}</dt><dd>{pair(MODES[r.preferred_mode], hi)} · {r.preferred_language === 'hi' ? 'हिन्दी' : 'English'}{r.preferred_times ? ` · ${r.preferred_times}` : ''}</dd></div>
      {r.contact_phone && <div><dt>{T(hi, 'Phone', 'फ़ोन')}</dt><dd><a href={`tel:${r.contact_phone.replace(/\s/g, '')}`}>{r.contact_phone}</a></dd></div>}
      <div><dt>{T(hi, 'Burnout check', 'बर्नआउट जाँच')}</dt><dd>{r.burnout_shared ? <><b>{r.burnout_shared.score}/{r.burnout_shared.max_score}</b> · {pair(BURNOUT[r.burnout_shared.band] || [r.burnout_shared.band, r.burnout_shared.band], hi)} · {r.burnout_shared.taken_on}</> : T(hi, 'Not shared', 'साझा नहीं किया')}</dd></div>
    </dl>
    {!closed && <div className="cs-row cs-schedule">
      <label>{T(hi, 'Session time', 'सत्र का समय')}<input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></label>
      <button className="primary-btn" disabled={busy || !at} onClick={() => save({ scheduled_at: new Date(at).toISOString(), status: 'scheduled' })}>{r.status === 'scheduled' ? T(hi, 'Move session', 'समय बदलें') : T(hi, 'Book session', 'सत्र तय करें')}</button>
    </div>}
    <label className="cs-note">{T(hi, 'Your private notes', 'आपके निजी नोट्स')} <small>{T(hi, 'Only you can see these', 'सिर्फ़ आप देख सकते हैं')}</small>
      <textarea value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} /></label>
    <ErrorNote error={error} />
    <div className="live-actions">
      <button className="secondary-btn" disabled={busy || note === (r.counsellor_note || '')} onClick={() => save({ counsellor_note: note })}>{T(hi, 'Save notes', 'नोट्स सहेजें')}</button>
      {r.status === 'scheduled' && <button className="secondary-btn" disabled={busy} onClick={() => save({ status: 'completed', counsellor_note: note })}><Icon name="check" size={16} /> {T(hi, 'Mark completed', 'पूरा हुआ')}</button>}
    </div>
  </section>
}

/* ------------------------------------------------------------------ admin: match requests */
export function AdminCounselling({ hi, header }) {
  const [status, setStatus] = useState('active')
  const reqs = useLoad(() => api.adminCounselling(status), `cs-${status}`)
  const people = useLoad(() => api.adminCounsellors(), 'counsellors')
  return <>
    <WorkspaceHeader title={T(hi, 'Caregiver counselling', 'देखभालकर्ता काउंसलिंग')} subtitle={T(hi, 'Match each caregiver with a verified counsellor who speaks their language', 'हर देखभालकर्ता को उनकी भाषा बोलने वाले प्रमाणित काउंसलर से जोड़ें')} {...header} />
    <div className="admin-tabs" role="tablist" data-tour="admin-counselling">{[['active', 'Active', 'सक्रिय'], ['all', 'All', 'सभी']].map(([k, en, h]) =>
      <button key={k} role="tab" aria-selected={status === k} className={status === k ? 'active' : ''} onClick={() => setStatus(k)}>{T(hi, en, h)}</button>)}</div>
    {people.data && !people.data.length && <div className="live-note">{T(hi, 'No verified counsellors yet. Approve one under Verification (they apply with an RCI registration).', 'अभी कोई प्रमाणित काउंसलर नहीं। सत्यापन में किसी को स्वीकृत करें (वे RCI पंजीकरण से आवेदन करते हैं)।')}</div>}
    <ErrorNote error={reqs.error} onRetry={reqs.reload} />
    {!reqs.data ? <Skeleton variant="panel" /> : !reqs.data.length ? <Empty>{T(hi, 'No counselling requests.', 'कोई काउंसलिंग अनुरोध नहीं।')}</Empty>
      : <div className="cs-list">{reqs.data.map((r) => <AdminRequest key={r.request_id} r={r} hi={hi} counsellors={people.data || []} onDone={reqs.reload} />)}</div>}
  </>
}

function AdminRequest({ r, hi, counsellors, onDone }) {
  const [pick, setPick] = useState(r.counsellor?.user_id || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const assign = async () => { setBusy(true); setError(null); try { await api.assignCounsellor(r.request_id, pick); onDone() } catch (e) { setError(e) } finally { setBusy(false) } }
  return <section className="panel cs-session">
    <div className="admin-app-head"><div className="avatar">{(r.caregiver_name || '?').slice(0, 1)}</div>
      <div><h3>{r.caregiver_name || T(hi, 'Caregiver', 'देखभालकर्ता')}</h3><small>{timeAgo(r.created_at, hi)} · {r.preferred_language === 'hi' ? 'हिन्दी' : 'English'} · {pair(MODES[r.preferred_mode], hi)}</small></div><StatusPill s={r.status} hi={hi} /></div>
    {r.burnout_shared?.band === 'high' && <p className="cs-priority"><Icon name="alert" size={15} /> {T(hi, `High caregiver burden (${r.burnout_shared.score}/48): match soon`, `ज़्यादा बोझ (${r.burnout_shared.score}/48): जल्दी जोड़ें`)}</p>}
    {r.scheduled_at && <p className="cs-when"><Icon name="calendar" size={16} /> {when(r.scheduled_at, hi)} · {r.counsellor?.full_name} ({proTitle(r.counsellor?.qualification, hi)})</p>}
    {['open', 'assigned'].includes(r.status) && <div className="cs-row cs-schedule">
      <label>{T(hi, 'Counsellor', 'काउंसलर')}<select value={pick} onChange={(e) => setPick(e.target.value)}>
        <option value="">{T(hi, 'Choose…', 'चुनें…')}</option>
        {counsellors.map((c) => <option key={c.user_id} value={c.user_id}>{c.full_name} · {proTitle(c.qualification, hi)}</option>)}</select></label>
      <button className="primary-btn" disabled={busy || !pick || pick === r.counsellor?.user_id} onClick={assign}>{r.counsellor ? T(hi, 'Re-match', 'फिर से जोड़ें') : T(hi, 'Match', 'जोड़ें')}</button>
    </div>}
    <ErrorNote error={error} />
  </section>
}
