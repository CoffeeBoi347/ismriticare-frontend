// Vitals: BP lying and standing (orthostatic drop = fall risk), pulse, weight every 15 days, blood sugar (daily
// for diabetics), bowel, urine and medicines. The server computes the flags and sends a worrying reading to the
// Vaidya. Charts: one per measure (never two y-axes), hover for details, and a table of every reading.
import { useMemo, useState } from 'react'
import { api } from './api'
import { useLoad } from './hooks'
import { friendlyDate } from './labels'
import { Empty, ErrorNote, Icon, PatientSelector, Pill, Skeleton, WorkspaceHeader } from './ui'

const T = (hi, en, hindi) => (hi ? hindi : en)
const pick = (p, hi) => p[hi ? 1 : 0]
const URINE = { normal: ['Normal', 'सामान्य'], less: ['Less than usual', 'सामान्य से कम'], pain: ['Pain or burning', 'दर्द या जलन'], leaking: ['Leaking', 'रिसाव'] }
const MEDS = { all: ['All taken', 'सब लीं'], some_missed: ['Some missed', 'कुछ छूटीं'], none: ['None taken', 'कोई नहीं ली'] }
const DUE = { bp: ['Blood pressure', 'BP'], weight: ['Weight', 'वज़न'], sugar: ['Blood sugar', 'शुगर'] }
const bpText = (s, d) => (s != null ? `${s}/${d}` : '–')
const parseBp = (t) => { const m = /^\s*(\d{2,3})\s*[/\-\s]\s*(\d{2,3})\s*$/.exec(t || ''); return m ? [+m[1], +m[2]] : null }
const toTime = (d) => new Date(`${d}T00:00:00`).getTime()
const dropOf = (r) => (r.bp_lying_sys != null && r.bp_standing_sys != null ? [r.bp_lying_sys - r.bp_standing_sys, r.bp_lying_dia - r.bp_standing_dia] : null)
const isOrtho = (r) => (r.flags || []).some((f) => f.code === 'orthostatic')

/* ------------------------------------------------------------------ caregiver page */
export function VitalsPage({ hi, list, selected, selectedPatientId, setSelectedPatientId, header }) {
  const data = useLoad(() => api.vitals(selectedPatientId, 90), `vitals:${selectedPatientId}`)
  const [adding, setAdding] = useState(false)
  const [saved, setSaved] = useState(null)
  const canWrite = selected.my_access.access_scope !== 'view'
  const name = selected.full_name.split(' ')[0]
  const d = data.data
  return <>
    <WorkspaceHeader title={T(hi, 'Vitals', 'वाइटल्स')} subtitle={T(hi, `BP, sugar, weight and more for ${name}`, `${name} का BP, शुगर, वज़न और बाकी`)} {...header} />
    <PatientSelector patients={list} selectedPatientId={selectedPatientId} setSelectedPatientId={setSelectedPatientId} hi={hi} label={T(hi, 'Vitals for', 'इस मरीज़ के लिए')} />
    <ErrorNote error={data.error} onRetry={data.reload} />
    {!d ? <Skeleton variant="panel" /> : <>
      <DueStrip d={d} hi={hi} canWrite={canWrite} patientId={selectedPatientId} onChange={data.reload} onAdd={() => { setSaved(null); setAdding(true) }} />
      {saved && <SavedNote r={saved} hi={hi} onClose={() => setSaved(null)} />}
      {adding && <VitalsForm hi={hi} diabetic={d.diabetic} due={d.due} patientId={selectedPatientId} onCancel={() => setAdding(false)}
        onSaved={(r) => { setAdding(false); setSaved(r); data.reload() }} />}
      <Attention items={d.items} hi={hi} />
      <VitalsCharts d={d} hi={hi} />
      <VitalsTable items={d.items} hi={hi} />
      <p className="as-fine">{T(hi, 'Limits used: a fall of 20 or more in the top BP number (or 10 in the bottom one) on standing; sugar below 70, or 250 and above (200 if not diabetic); pulse outside 50–110. These are common starting points: the Vaidya or doctor should confirm limits for this person.', 'इस्तेमाल की गई सीमाएँ: खड़े होने पर ऊपर वाला BP 20 या ज़्यादा (या नीचे वाला 10) गिरे; शुगर 70 से कम, या 250 और ऊपर (डायबिटीज़ न हो तो 200); नब्ज़ 50–110 से बाहर। ये आम शुरुआती सीमाएँ हैं: वैद्य या डॉक्टर इस व्यक्ति के लिए पुष्टि करें।')}</p>
    </>}
  </>
}

function DueStrip({ d, hi, canWrite, patientId, onChange, onAdd }) {
  const [busy, setBusy] = useState(false)
  const setDiabetic = async (v) => { setBusy(true); try { await api.setDiabetic(patientId, v); onChange() } finally { setBusy(false) } }
  const due = d.due.filter((x) => x.due)
  return <section className="panel vt-due" data-tour="vitals-due">
    <div className="vt-due-main">
      <h3>{due.length ? T(hi, 'To measure today', 'आज मापना है') : T(hi, 'All caught up for today', 'आज का सब हो गया')}</h3>
      <div className="vt-chips">{d.due.map((x) => <span key={x.item} className={`vt-chip ${x.due ? 'due' : 'done'}`}>
        <Icon name={x.due ? 'bell' : 'check'} size={14} />{pick(DUE[x.item], hi)}
        <small>{x.every_days === 1 ? T(hi, 'daily', 'रोज़') : T(hi, `every ${x.every_days} days`, `हर ${x.every_days} दिन`)}{x.last_on ? ` · ${T(hi, 'last', 'पिछली')} ${friendlyDate(x.last_on, hi)}` : ''}</small></span>)}</div>
    </div>
    <div className="vt-due-side">
      {canWrite && <button className="primary-btn" onClick={onAdd}><Icon name="plus" size={17} />{T(hi, 'Add a reading', 'रीडिंग जोड़ें')}</button>}
      <div className="vt-diabetic" role="group" aria-label={T(hi, 'Diabetic?', 'डायबिटीज़?')}>
        <span>{T(hi, 'Diabetic?', 'डायबिटीज़?')}</span>
        {[[true, 'Yes', 'हाँ'], [false, 'No', 'नहीं']].map(([v, en, h]) => <button key={en} type="button" disabled={!canWrite || busy}
          className={d.diabetic === v ? 'active' : ''} aria-pressed={d.diabetic === v} onClick={() => setDiabetic(v)}>{T(hi, en, h)}</button>)}
        {d.diabetic_source === 'conditions' && <small>{T(hi, 'guessed from conditions', 'बीमारियों की सूची से अनुमान')}</small>}
      </div>
    </div>
  </section>
}

function SavedNote({ r, hi, onClose }) {
  const flags = r.flags || []
  return <section className={`panel vt-saved ${flags.some((f) => f.level === 'review') ? 'warn' : ''}`} role="status">
    <div><b>{flags.length ? T(hi, 'Saved. Please note:', 'सहेजा गया। ध्यान दें:') : T(hi, 'Saved. Nothing unusual in this reading.', 'सहेजा गया। इस रीडिंग में कुछ असामान्य नहीं।')}</b>
      {flags.length > 0 && <ul>{flags.map((f) => <li key={f.code}>{hi ? f.hi : f.en}</li>)}</ul>}
      {r.review_created && <p><Icon name="shield" size={15} /> {T(hi, 'Sent to the Vaidya to review.', 'वैद्य को समीक्षा के लिए भेजा गया।')}</p>}</div>
    <button className="text-btn" onClick={onClose}>{T(hi, 'Close', 'बंद करें')}</button>
  </section>
}

/* ------------------------------------------------------------------ form */
function VitalsForm({ hi, diabetic, due, patientId, onCancel, onSaved }) {
  const [f, setF] = useState({ lying: '', standing: '', pulse: '', weight: '', sugar: '', bowel: '', urine: null, medicines: null, dizzy: false, note: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }))
  const ly = parseBp(f.lying), st = parseBp(f.standing)
  const drop = ly && st ? [ly[0] - st[0], ly[1] - st[1]] : null
  const ortho = drop && (drop[0] >= 20 || drop[1] >= 10)
  const isDue = (k) => due.find((x) => x.item === k)?.due
  const badBp = (f.lying && !ly) || (f.standing && !st)
  const num = (v) => (v === '' ? null : Number(v))
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setError(null)
    try {
      const r = await api.addVitals(patientId, {
        bp_lying_sys: ly?.[0] ?? null, bp_lying_dia: ly?.[1] ?? null, bp_standing_sys: st?.[0] ?? null, bp_standing_dia: st?.[1] ?? null,
        pulse: num(f.pulse), weight_kg: num(f.weight), blood_sugar: num(f.sugar), bowel_count: num(f.bowel),
        urine: f.urine, medicines: f.medicines, dizzy: f.dizzy || null, note: f.note.trim() || null,
      })
      onSaved(r)
    } catch (err) { setError(err) } finally { setBusy(false) }
  }
  const chips = (k, map) => <div className="vt-choice">{Object.entries(map).map(([v, l]) => <button type="button" key={v} className={f[k] === v ? 'selected' : ''} aria-pressed={f[k] === v} onClick={() => set(k)(f[k] === v ? null : v)}>{pick(l, hi)}</button>)}</div>
  return <form className="panel vt-form" onSubmit={save}>
    <h3>{T(hi, 'Today’s reading', 'आज की रीडिंग')}</h3>
    <p className="vt-help">{T(hi, 'Take lying BP after 5 minutes of rest. Then help them stand and measure again after 1 to 3 minutes. Fill only what you measured today.', '5 मिनट लेटकर आराम के बाद BP लें। फिर सहारा देकर खड़ा करें और 1 से 3 मिनट बाद फिर लें। आज जो मापा, वही भरें।')}</p>
    <div className="vt-grid">
      <label>{T(hi, 'BP lying', 'लेटकर BP')}<input inputMode="numeric" placeholder="130/80" value={f.lying} onChange={set('lying')} aria-invalid={!!(f.lying && !ly)} /></label>
      <label>{T(hi, 'BP standing (after 1–3 min)', 'खड़े होकर BP (1–3 मिनट बाद)')}<input inputMode="numeric" placeholder="120/76" value={f.standing} onChange={set('standing')} aria-invalid={!!(f.standing && !st)} /></label>
      <p className={`vt-live ${ortho ? 'bad' : ''}`} aria-live="polite">{drop
        ? (ortho ? T(hi, `Drop on standing: ${drop[0]}/${drop[1]}. That is an orthostatic drop: fall risk.`, `खड़े होने पर गिरावट: ${drop[0]}/${drop[1]}। यह ऑर्थोस्टैटिक गिरावट है: गिरने का ख़तरा।`)
          : T(hi, `Drop on standing: ${drop[0]}/${drop[1]}. Within the usual limit.`, `खड़े होने पर गिरावट: ${drop[0]}/${drop[1]}। सामान्य सीमा में।`))
        : badBp ? T(hi, 'Write BP as two numbers, like 130/80.', 'BP दो संख्याओं में लिखें, जैसे 130/80।')
          : T(hi, 'Enter both to see the drop on standing.', 'खड़े होने पर गिरावट देखने के लिए दोनों भरें।')}</p>
      <label>{T(hi, 'Pulse (per min)', 'नब्ज़ (प्रति मिनट)')}<input type="number" inputMode="numeric" min="25" max="220" value={f.pulse} onChange={set('pulse')} /></label>
      <label>{T(hi, 'Weight (kg)', 'वज़न (kg)')} {isDue('weight') && <Pill tone="gold">{T(hi, 'due', 'बाकी')}</Pill>}<input type="number" inputMode="decimal" step="0.1" min="15" max="250" value={f.weight} onChange={set('weight')} /></label>
      <label>{T(hi, 'Blood sugar (mg/dL)', 'शुगर (mg/dL)')} {isDue('sugar') && <Pill tone="gold">{T(hi, 'due', 'बाकी')}</Pill>}<input type="number" inputMode="numeric" min="20" max="700" value={f.sugar} onChange={set('sugar')} placeholder={diabetic ? T(hi, 'daily', 'रोज़') : ''} /></label>
      <label>{T(hi, 'Bowel movements today', 'आज शौच कितनी बार')}<input type="number" inputMode="numeric" min="0" max="15" value={f.bowel} onChange={set('bowel')} /></label>
    </div>
    <fieldset className="vt-field"><legend>{T(hi, 'Urine', 'पेशाब')}</legend>{chips('urine', URINE)}</fieldset>
    <fieldset className="vt-field"><legend>{T(hi, 'Medicines today', 'आज की दवाएँ')}</legend>{chips('medicines', MEDS)}</fieldset>
    <label className="cs-check"><input type="checkbox" checked={f.dizzy} onChange={set('dizzy')} /><span>{T(hi, 'Dizzy or unsteady on standing', 'खड़े होने पर चक्कर या लड़खड़ाहट')}</span></label>
    <label className="as-notes-field">{T(hi, 'Note', 'टिप्पणी')} <small>{T(hi, 'Optional', 'वैकल्पिक')}</small><textarea value={f.note} maxLength={500} onChange={set('note')} /></label>
    <ErrorNote error={error} />
    <div className="live-actions"><button type="button" className="secondary-btn" onClick={onCancel}>{T(hi, 'Cancel', 'रद्द करें')}</button>
      <button className="primary-btn" disabled={busy || badBp}>{busy ? T(hi, 'Saving…', 'सहेजा जा रहा है…') : T(hi, 'Save reading', 'रीडिंग सहेजें')}</button></div>
  </form>
}

/* ------------------------------------------------------------------ flags needing attention (last 3 days) */
function Attention({ items, hi, audience }) {
  const [now] = useState(() => Date.now())
  const recent = items.filter((r) => now - toTime(r.observed_on) <= 4 * 86400000 && r.flags?.length)
  if (!recent.length) return null
  return <section className="panel vt-attention">
    <h3><Icon name="alert" size={18} /> {audience === 'vaidya' ? 'Flags in the last 3 days' : T(hi, 'Needs attention (last 3 days)', 'ध्यान दें (पिछले 3 दिन)')}</h3>
    <ul>{recent.flatMap((r) => r.flags.map((f) => <li key={`${r.vitals_id}-${f.code}`} className={f.level}>
      <span>{hi ? f.hi : f.en}</span><small>{friendlyDate(r.observed_on, hi)}{f.level === 'review' ? T(hi, ' · sent to Vaidya', ' · वैद्य को भेजा') : ''}</small></li>))}</ul>
  </section>
}

/* ------------------------------------------------------------------ charts */
const W = 560, H = 200, L = 36, R = 14, TOP = 14, B = 26

function scaleX(times) {
  let t0 = Math.min(...times), t1 = Math.max(...times)
  if (t1 - t0 < 6 * 86400000) { const mid = (t0 + t1) / 2; t0 = mid - 3 * 86400000; t1 = mid + 3 * 86400000 }
  const pad = (t1 - t0) * 0.05
  return (t) => L + ((t - t0 + pad) / (t1 - t0 + 2 * pad)) * (W - L - R)
}

function Tip({ at, children }) {
  return <div className="pc-tip" role="status" style={{ left: `${(at[0] / W) * 100}%`, top: `${(at[1] / H) * 100}%` }}>{children}</div>
}

function BpChart({ items, hi }) {
  const pts = useMemo(() => items.filter((r) => r.bp_lying_sys != null || r.bp_standing_sys != null).slice(0, 14).reverse(), [items])
  const [hover, setHover] = useState(null)
  if (!pts.length) return <ChartShell title={T(hi, 'Blood pressure', 'ब्लड प्रेशर')} sub={T(hi, 'Daily · bars run from the bottom to the top number', 'रोज़ · बार नीचे वाले से ऊपर वाले नंबर तक')} empty={T(hi, 'No BP readings yet.', 'अभी कोई BP रीडिंग नहीं।')} />
  const vals = pts.flatMap((r) => [r.bp_lying_sys, r.bp_lying_dia, r.bp_standing_sys, r.bp_standing_dia]).filter((v) => v != null)
  const lo = Math.min(60, ...vals) - 5, hiV = Math.max(150, ...vals) + 5
  const y = (v) => TOP + (1 - (v - lo) / (hiV - lo)) * (H - TOP - B)
  const x = scaleX(pts.map((r) => toTime(r.observed_on)))
  const h = hover != null ? pts[hover] : null
  const orthoCount = pts.filter(isOrtho).length
  return <ChartShell title={T(hi, 'Blood pressure', 'ब्लड प्रेशर')} sub={T(hi, 'Daily · each bar runs from the bottom to the top number', 'रोज़ · हर बार नीचे वाले से ऊपर वाले नंबर तक')}
    legend={<><span className="vt-key lying">{T(hi, 'Lying', 'लेटकर')}</span><span className="vt-key standing">{T(hi, 'Standing', 'खड़े होकर')}</span><span className="vt-key ortho">{T(hi, 'Drop on standing', 'खड़े होने पर गिरावट')}</span></>}
    summary={T(hi, `${pts.length} readings. ${orthoCount ? `${orthoCount} with a drop on standing.` : 'No drop on standing.'}`, `${pts.length} रीडिंग। ${orthoCount ? `${orthoCount} में खड़े होने पर गिरावट।` : 'खड़े होने पर कोई गिरावट नहीं।'}`)}>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={T(hi, 'Blood pressure chart', 'ब्लड प्रेशर चार्ट')}>
      {[140, 90].map((v) => <g key={v}><line className="vt-ref" x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text className="pc-axis" x={L - 6} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
      {pts.map((r, i) => { const cx = x(toTime(r.observed_on)); return <g key={r.vitals_id}>
        {r.bp_lying_sys != null && <rect className="vt-bar lying" x={cx - 7} y={y(r.bp_lying_sys)} width={6} height={Math.max(2, y(r.bp_lying_dia) - y(r.bp_lying_sys))} rx={3} />}
        {r.bp_standing_sys != null && <rect className="vt-bar standing" x={cx + 1} y={y(r.bp_standing_sys)} width={6} height={Math.max(2, y(r.bp_standing_dia) - y(r.bp_standing_sys))} rx={3} />}
        {isOrtho(r) && <g className="vt-ortho"><circle cx={cx} cy={y(Math.max(r.bp_lying_sys, r.bp_standing_sys)) - 10} r={6} /><text x={cx} y={y(Math.max(r.bp_lying_sys, r.bp_standing_sys)) - 6.5} textAnchor="middle">!</text></g>}
        <rect className="pc-hit" x={cx - 13} y={TOP} width={26} height={H - TOP - B} tabIndex={0}
          aria-label={`${friendlyDate(r.observed_on, hi)}: ${T(hi, 'lying', 'लेटकर')} ${bpText(r.bp_lying_sys, r.bp_lying_dia)}, ${T(hi, 'standing', 'खड़े')} ${bpText(r.bp_standing_sys, r.bp_standing_dia)}`}
          onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} />
      </g> })}
      {[pts[0], pts[pts.length - 1]].filter((p, i, a) => i === 0 || p !== a[0]).map((r) => <text key={`d${r.vitals_id}`} className="pc-axis" x={x(toTime(r.observed_on))} y={H - 7} textAnchor="middle">{friendlyDate(r.observed_on, hi)}</text>)}
    </svg>
    {h && <Tip at={[x(toTime(h.observed_on)), y(Math.max(h.bp_lying_sys || 0, h.bp_standing_sys || 0))]}>
      <b>{friendlyDate(h.observed_on, hi)}</b>
      <span>{T(hi, 'Lying', 'लेटकर')} {bpText(h.bp_lying_sys, h.bp_lying_dia)} · {T(hi, 'Standing', 'खड़े')} {bpText(h.bp_standing_sys, h.bp_standing_dia)}</span>
      {dropOf(h) && <span>{T(hi, 'Drop', 'गिरावट')} {dropOf(h).join('/')}{isOrtho(h) ? T(hi, ' (fall risk)', ' (गिरने का ख़तरा)') : ''}</span>}
    </Tip>}
  </ChartShell>
}

function LineChart({ items, field, title, sub, unit, hi, refs = [], zones = [], digits = 0 }) {
  const pts = useMemo(() => items.filter((r) => r[field] != null).slice(0, 20).reverse(), [items, field])
  const [hover, setHover] = useState(null)
  if (!pts.length) return <ChartShell title={title} sub={sub} empty={T(hi, 'No readings yet.', 'अभी कोई रीडिंग नहीं।')} />
  const vals = pts.map((r) => Number(r[field]))
  const lo0 = Math.min(...vals, ...refs.map((r) => r.v)), hi0 = Math.max(...vals, ...refs.map((r) => r.v))
  const pad = Math.max((hi0 - lo0) * 0.18, field === 'weight_kg' ? 2 : 10)
  const lo = lo0 - pad, hiV = hi0 + pad
  const y = (v) => TOP + (1 - (v - lo) / (hiV - lo)) * (H - TOP - B)
  const x = scaleX(pts.map((r) => toTime(r.observed_on)))
  const h = hover != null ? pts[hover] : null
  const first = pts[0], last = pts[pts.length - 1]
  const fmt = (v) => Number(v).toFixed(digits)
  return <ChartShell title={title} sub={sub}
    summary={pts.length > 1 ? T(hi, `From ${fmt(first[field])} to ${fmt(last[field])} ${unit}.`, `${fmt(first[field])} से ${fmt(last[field])} ${unit}।`) : T(hi, `One reading: ${fmt(last[field])} ${unit}.`, `एक रीडिंग: ${fmt(last[field])} ${unit}।`)}>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
      {zones.map((z) => <rect key={`${z.cls}-${z.from}`} className={`pc-zone ${z.cls}`} x={L} width={W - L - R} y={y(Math.min(z.to, hiV))} height={Math.max(0, y(Math.max(z.from, lo)) - y(Math.min(z.to, hiV)))} />)}
      {refs.map((r) => <g key={r.v}><line className="vt-ref" x1={L} x2={W - R} y1={y(r.v)} y2={y(r.v)} /><text className="pc-axis" x={L - 6} y={y(r.v) + 4} textAnchor="end">{r.v}</text></g>)}
      {pts.length > 1 && <polyline className="pc-line" points={pts.map((r) => `${x(toTime(r.observed_on))},${y(Number(r[field]))}`).join(' ')} />}
      {pts.map((r, i) => { const cx = x(toTime(r.observed_on)), cy = y(Number(r[field])); const flagged = (r.flags || []).some((f) => f.code.startsWith({ blood_sugar: 'sugar', weight_kg: 'weight', pulse: 'pulse' }[field]))
        return <g key={r.vitals_id}>
          <circle className={`pc-dot ${flagged ? 'vt-flagged' : ''}`} cx={cx} cy={cy} r={hover === i ? 6.5 : 5} />
          <circle className="pc-hit" cx={cx} cy={cy} r={14} tabIndex={0} aria-label={`${friendlyDate(r.observed_on, hi)}: ${fmt(r[field])} ${unit}`}
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} />
        </g> })}
      <text className="pc-last" x={x(toTime(last.observed_on))} y={y(Number(last[field])) - 11} textAnchor="middle">{fmt(last[field])}</text>
      {[first, last].filter((p, i, a) => i === 0 || p !== a[0]).map((r) => <text key={`d${r.vitals_id}`} className="pc-axis" x={x(toTime(r.observed_on))} y={H - 7} textAnchor="middle">{friendlyDate(r.observed_on, hi)}</text>)}
    </svg>
    {h && <Tip at={[x(toTime(h.observed_on)), y(Number(h[field]))]}><b>{fmt(h[field])} {unit}</b><span>{friendlyDate(h.observed_on, hi)}</span></Tip>}
  </ChartShell>
}

function ChartShell({ title, sub, legend, summary, empty, children }) {
  return <figure className="pc vt-chart">
    <figcaption className="pc-head"><div><h3>{title}</h3><small>{sub}</small></div>{legend && <div className="vt-legend">{legend}</div>}</figcaption>
    {empty ? <p className="as-tool-empty">{empty}</p> : <div className="pc-plot">{children}</div>}
    {summary && <p className="pc-summary">{summary}</p>}
  </figure>
}

export function VitalsCharts({ d, hi }) {
  const high = d.diabetic ? 250 : 200
  return <section className="panel pc-panel" data-tour="vitals-charts">
    <div className="pc-grid vt-charts">
      <BpChart items={d.items} hi={hi} />
      <LineChart items={d.items} field="blood_sugar" unit="mg/dL" hi={hi} title={T(hi, 'Blood sugar', 'ब्लड शुगर')}
        sub={d.diabetic ? T(hi, 'Daily (diabetic) · shaded = outside the safe range', 'रोज़ (डायबिटीज़) · रंगीन = सुरक्षित सीमा से बाहर') : T(hi, 'Every 15 days · shaded = outside the safe range', 'हर 15 दिन · रंगीन = सुरक्षित सीमा से बाहर')}
        refs={[{ v: 70 }, { v: high }]} zones={[{ cls: 'tone-bad', from: -1000, to: 70 }, { cls: 'tone-warn', from: high, to: 2000 }]} />
      <LineChart items={d.items} field="weight_kg" unit="kg" digits={1} hi={hi} title={T(hi, 'Weight', 'वज़न')} sub={T(hi, 'Every 15 days · a 5% loss in a month is flagged', 'हर 15 दिन · एक महीने में 5% कमी पर चेतावनी')} />
      <LineChart items={d.items} field="pulse" unit={T(hi, 'per min', 'प्रति मिनट')} hi={hi} title={T(hi, 'Pulse', 'नब्ज़')} sub={T(hi, 'Shaded = outside 50–110', 'रंगीन = 50–110 से बाहर')}
        refs={[{ v: 50 }, { v: 110 }]} zones={[{ cls: 'tone-bad', from: -1000, to: 50 }, { cls: 'tone-bad', from: 110, to: 2000 }]} />
    </div>
  </section>
}

export function VitalsTable({ items, hi }) {
  if (!items.length) return <Empty>{T(hi, 'No readings yet. Add the first one above.', 'अभी कोई रीडिंग नहीं। ऊपर से पहली जोड़ें।')}</Empty>
  return <details className="pc-table vt-table panel" open={items.length <= 5}>
    <summary>{T(hi, `All readings (${items.length})`, `सभी रीडिंग (${items.length})`)}</summary>
    <div className="vt-scroll"><table>
      <thead><tr><th>{T(hi, 'Date', 'तारीख')}</th><th>{T(hi, 'Lying', 'लेटकर')}</th><th>{T(hi, 'Standing', 'खड़े')}</th><th>{T(hi, 'Drop', 'गिरावट')}</th><th>{T(hi, 'Pulse', 'नब्ज़')}</th><th>{T(hi, 'Sugar', 'शुगर')}</th><th>{T(hi, 'Weight', 'वज़न')}</th><th>{T(hi, 'Bowel', 'शौच')}</th><th>{T(hi, 'Urine', 'पेशाब')}</th><th>{T(hi, 'Medicines', 'दवाएँ')}</th></tr></thead>
      <tbody>{items.map((r) => <tr key={r.vitals_id} className={r.flags?.some((f) => f.level === 'review') ? 'bad' : ''}>
        <td>{friendlyDate(r.observed_on, hi)}</td><td>{bpText(r.bp_lying_sys, r.bp_lying_dia)}</td><td>{bpText(r.bp_standing_sys, r.bp_standing_dia)}</td>
        <td>{dropOf(r) ? dropOf(r).join('/') : '–'}</td><td>{r.pulse ?? '–'}</td><td>{r.blood_sugar ?? '–'}</td><td>{r.weight_kg ?? '–'}</td><td>{r.bowel_count ?? '–'}</td>
        <td>{r.urine ? pick(URINE[r.urine], hi) : '–'}</td><td>{r.medicines ? pick(MEDS[r.medicines], hi) : '–'}</td></tr>)}</tbody>
    </table></div>
  </details>
}

/* ------------------------------------------------------------------ Vaidya: patient record panel (English) */
export function PatientVitals({ patientId }) {
  const data = useLoad(() => api.vitals(patientId, 90), `vitals:${patientId}`)
  const d = data.data
  return <section className="panel live-section" data-tour="record-vitals">
    <div className="panel-head"><span className="eyebrow">Vitals</span>{d && <small className="live-meta">{d.diabetic ? 'Diabetic: daily sugar' : 'Not diabetic: sugar every 15 days'}</small>}</div>
    <ErrorNote error={data.error} onRetry={data.reload} />
    {!d ? <Skeleton variant="panel" /> : !d.items.length ? <Empty>No vitals recorded yet. The family records them from the Vitals page.</Empty> : <>
      <Attention items={d.items} hi={false} audience="vaidya" />
      <VitalsCharts d={d} hi={false} />
      <VitalsTable items={d.items} hi={false} />
    </>}
  </section>
}

/* Compact view for the Vaidya's review detail (source = one vitals reading). */
export function VitalsSummary({ r }) {
  return <div className="as-summary">
    <p className="live-meta">Vitals · {r.observed_on}</p>
    <dl className="admin-kv">
      <div><dt>BP lying / standing</dt><dd>{bpText(r.bp_lying_sys, r.bp_lying_dia)} / {bpText(r.bp_standing_sys, r.bp_standing_dia)}{dropOf(r) ? ` (drop ${dropOf(r).join('/')})` : ''}</dd></div>
      {r.pulse != null && <div><dt>Pulse</dt><dd>{r.pulse}</dd></div>}
      {r.blood_sugar != null && <div><dt>Blood sugar</dt><dd>{r.blood_sugar} mg/dL</dd></div>}
      {r.weight_kg != null && <div><dt>Weight</dt><dd>{r.weight_kg} kg</dd></div>}
      {r.dizzy && <div><dt>Dizzy on standing</dt><dd>Yes</dd></div>}
    </dl>
    <ul className="vt-flaglist">{(r.flags || []).map((f) => <li key={f.code} className={f.level}>{f.en}</li>)}</ul>
  </div>
}
