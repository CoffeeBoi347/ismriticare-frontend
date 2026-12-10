// Silent-decline card, Suraksha (herb x medicine) panel and the Vaidya's rule sign-off page.
// The decline check and Suraksha are plain rules on the server; AyurParam only writes the explanation a
// Vaidya reviews before a rule is approved. Caregivers only ever see approved rules.
import { useState } from 'react'
import { api } from './api'
import { useLoad } from './hooks'
import { friendlyDate, timeAgo } from './labels'
import { Empty, ErrorNote, Icon, Pill, Skeleton, WorkspaceHeader } from './ui'

const T = (hi, en, hindi) => (hi ? hindi : en)

/* ------------------------------------------------------------------ silent decline */
const MEASURE = {
  sleep_hours: { en: 'Sleep', hi: 'नींद', what: ['hours a night', 'घंटे रोज़ रात'] },
  sleep_quality: { en: 'Poor nights', hi: 'ख़राब रातें', what: ['of nights were poor', 'रातें ख़राब रहीं'] },
  appetite: { en: 'Appetite', hi: 'भूख', what: ['of days with low appetite', 'दिन भूख कम रही'] },
  mood: { en: 'Mood', hi: 'मनोदशा', what: ['of days low, anxious, irritable or confused', 'दिन उदास, चिंतित, चिड़चिड़े या उलझन में'] },
  agitation: { en: 'Restlessness', hi: 'बेचैनी', what: ['of days restless or agitated', 'दिन बेचैनी रही'] },
}
const pct = (v) => `${Math.round((v || 0) * 100)}%`

function CompareBars({ m, hi }) {
  const hours = m.unit === 'hours'
  const max = hours ? Math.max(9, m.baseline || 0, m.recent || 0) : 1
  const fmt = (v) => (hours ? `${(v ?? 0).toFixed(1)} h` : pct(v))
  return <div className="dc-bars" role="img" aria-label={`${T(hi, 'Month before', 'पिछला महीना')} ${fmt(m.baseline)}, ${T(hi, 'last 7 days', 'पिछले 7 दिन')} ${fmt(m.recent)}`}>
    <div className="dc-bar before"><i style={{ width: `${((m.baseline || 0) / max) * 100}%` }} /><span>{fmt(m.baseline)}</span></div>
    <div className="dc-bar now"><i style={{ width: `${((m.recent || 0) / max) * 100}%` }} /><span>{fmt(m.recent)}</span></div>
  </div>
}

export function DeclineCard({ patientId, hi, audience = 'caregiver', name }) {
  const d = useLoad(() => api.decline(patientId), patientId)
  if (d.error) return audience === 'vaidya' ? <ErrorNote error={d.error} onRetry={d.reload} /> : null
  if (!d.data) return audience === 'vaidya' ? <Skeleton lines={1} /> : null
  const r = d.data
  if (r.status !== 'decline') {
    if (audience !== 'vaidya') return null
    return <p className="dc-quiet"><Icon name="chart" size={16} />{r.status === 'stable'
      ? `Last 7 days look in line with the month before (${r.recent_logs} vs ${r.baseline_logs} check-ins).`
      : `Not enough check-ins to compare yet (${r.recent_logs} this week, ${r.baseline_logs} in the month before; needs 4 and 10).`}</p>
  }
  const worse = (r.measures || []).filter((m) => m.worse)
  return <section className="panel dc-card" aria-labelledby="dc-title">
    <div className="dc-head">
      <span className="dc-icon"><Icon name="chart" /></span>
      <div><span className="eyebrow">{T(hi, 'Slow change noticed', 'धीरे-धीरे बदलाव दिखा')}</span>
        <h2 id="dc-title">{T(hi, `The last 7 days look different for ${name || 'them'}`, `${name || 'उनके'} पिछले 7 दिन अलग दिख रहे हैं`)}</h2></div>
    </div>
    <p className="dc-lead">{T(hi, `Compared with the month before (${friendlyDate(r.baseline_from, hi)} – ${friendlyDate(r.baseline_to, hi)}), from ${r.recent_logs} daily check-ins:`, `पिछले महीने (${friendlyDate(r.baseline_from, hi)} – ${friendlyDate(r.baseline_to, hi)}) की तुलना में, ${r.recent_logs} दैनिक चेक-इन से:`)}</p>
    <ul className="dc-list">{worse.map((m) => <li key={m.key}>
      <div className="dc-label"><b>{T(hi, MEASURE[m.key].en, MEASURE[m.key].hi)}</b>
        <span>{m.unit === 'hours'
          ? T(hi, `${Math.abs(m.change).toFixed(1)} h less sleep a night`, `रोज़ रात ${Math.abs(m.change).toFixed(1)} घंटे कम नींद`)
          : T(hi, `${pct(m.recent)} ${MEASURE[m.key].what[0]} (was ${pct(m.baseline)})`, `${pct(m.recent)} ${MEASURE[m.key].what[1]} (पहले ${pct(m.baseline)})`)}</span></div>
      <CompareBars m={m} hi={hi} />
    </li>)}</ul>
    <div className="dc-legend"><span className="before">{T(hi, 'Month before', 'पिछला महीना')}</span><span className="now">{T(hi, 'Last 7 days', 'पिछले 7 दिन')}</span></div>
    <p className="dc-foot">{r.red_flag_days === 0
      ? T(hi, 'No single day crossed a red-flag line. This is a pattern across the week, which is easy to miss day to day.', 'किसी एक दिन ख़तरे का संकेत नहीं था। यह पूरे हफ़्ते का पैटर्न है, जो रोज़-रोज़ देखने में छूट जाता है।')
      : T(hi, `There ${r.red_flag_days === 1 ? 'was also 1 red-flag alert' : `were also ${r.red_flag_days} red-flag alerts`} this week.`, `इस हफ़्ते ${r.red_flag_days} ख़तरे के अलर्ट भी आए।`)}
    {' '}{audience === 'vaidya' ? 'Counts only, not a diagnosis. Thresholds: sleep 1 h shorter, or a measure worse on 3+ days and 35 points more often.'
      : T(hi, 'Your Vaidya can see this too. Keep doing the daily check-in; it is not a diagnosis.', 'आपके वैद्य भी इसे देख सकते हैं। दैनिक चेक-इन करते रहें; यह कोई निदान नहीं है।')}</p>
  </section>
}

/* ------------------------------------------------------------------ Suraksha findings */
const SEV = { high: ['High risk', 'ज़्यादा ख़तरा', 'red'], moderate: ['Use caution', 'सावधानी', 'gold'], low: ['Be aware', 'ध्यान रखें', 'blue'] }
const WHERE = {
  medicines: ['medicine list', 'दवाओं की सूची'], treatment: ['current treatment', 'मौजूदा इलाज'], care_plan: ['care plan', 'देखभाल योजना'],
  proposed_plan: ['proposed plan', 'प्रस्तावित योजना'], query: ['your check', 'आपकी जाँच'], draft: ['this draft', 'यह ड्राफ़्ट'],
}
const where = (k, hi) => (WHERE[k] ? WHERE[k][hi ? 1 : 0] : k)

export function FindingCard({ f, hi, queryLabel }) {
  const [sevEn, sevHi, tone] = SEV[f.severity] || SEV.moderate
  return <article className={`sk-finding ${f.severity}`}>
    <div className="sk-finding-head">
      <Pill tone={tone}>{T(hi, sevEn, sevHi)}</Pill>
      {f.status === 'draft' && <Pill>Draft rule, not shown to family</Pill>}
      <small>{(() => {
        const w = (k) => (k === 'query' && queryLabel ? queryLabel : where(k, hi))
        const a = w(f.herb_in), b = w(f.drug_in)
        return a === b ? T(hi, `Both found in the ${a}`, `दोनों ${a} में मिले`) : T(hi, `Found in ${a} and ${b}`, `${a} और ${b} में मिला`)
      })()}</small>
    </div>
    <h3>{T(hi, f.herb, f.herb_hi)} <span>+</span> {T(hi, f.drug_class, f.drug_class_hi)} <small>({f.drug_found})</small></h3>
    <p>{T(hi, f.effect_en, f.effect_hi)}</p>
    <p className="sk-advice"><Icon name="shield" size={16} /><b>{T(hi, f.advice_en, f.advice_hi)}</b></p>
    {(f.watch_en || f.watch_hi) && <p className="sk-watch"><b>{T(hi, 'Watch for: ', 'ध्यान दें: ')}</b>{T(hi, f.watch_en, f.watch_hi || f.watch_en)}</p>}
    {(hi ? f.explanation_hi : f.explanation_en) && <blockquote className="sk-expl">
      <span>{T(hi, 'Explained by AyurParam', 'AyurParam की व्याख्या')}{f.approved_by_name ? T(hi, `, reviewed by ${f.approved_by_name}`, `, ${f.approved_by_name} द्वारा जाँची गई`) : ''}</span>
      {hi ? f.explanation_hi : f.explanation_en}
    </blockquote>}
    <footer className="sk-sources">
      {f.approved_by_name && f.status === 'approved' && <span>{T(hi, `Rule approved by ${f.approved_by_name}`, `${f.approved_by_name} द्वारा स्वीकृत नियम`)}{f.approved_at ? ` · ${timeAgo(f.approved_at, hi)}` : ''}</span>}
      {(f.sources || []).map((s) => <a key={s.url || s.title} href={s.url} target="_blank" rel="noreferrer">{s.title}</a>)}
    </footer>
  </article>
}

export function SurakshaPanel({ patientId, hi, audience = 'caregiver', name, onOpenRules }) {
  const data = useLoad(() => api.suraksha(patientId), patientId)
  const [text, setText] = useState('')
  const [asked, setAsked] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const r = data.data ? { findings: [], herbs_detected: [], medicines_detected: [], rules_checked: 0, ...data.data } : null
  const ask = async (event) => {
    event.preventDefault()
    if (text.trim().length < 2) return
    setBusy(true); setError(null)
    try {
      const res = await api.surakshaCheck(text.trim(), patientId)
      setAsked({ text: text.trim(), findings: (res.findings || []).filter((f) => f.herb_in === 'query' || f.drug_in === 'query'), checked: res.rules_checked })
    } catch (err) { setError(err) } finally { setBusy(false) }
  }
  return <section className="panel live-section sk-panel" data-tour="suraksha">
    <div className="panel-head"><div>
      <span className="eyebrow">{T(hi, 'Suraksha · medicine safety', 'सुरक्षा · दवा सुरक्षा')}</span>
      <h2>{T(hi, 'Herbs and medicines together', 'जड़ी-बूटी और दवाएँ साथ में')}</h2>
    </div>{audience === 'vaidya' && onOpenRules && <button className="secondary-btn" onClick={onOpenRules}>Review rules</button>}</div>
    <ErrorNote error={data.error} onRetry={data.reload} />
    {!r && !data.error && <Skeleton lines={2} />}
    {r && <>
      {r.findings.length ? <div className="sk-list">{r.findings.map((f) => <FindingCard key={f.rule_id} f={f} hi={hi} />)}</div>
        : <Empty>{r.rules_checked === 0
          ? T(hi, 'No interaction rules have been approved by a Vaidya yet, so nothing was checked.', 'अभी तक वैद्य ने कोई नियम स्वीकृत नहीं किया है, इसलिए जाँच नहीं हुई।')
          : T(hi, `No known clashes among the herbs and medicines on ${name ? `${name}'s` : 'the'} record (checked against ${r.rules_checked} approved rules).`, `${name ? `${name} के` : ''} रिकॉर्ड की जड़ी-बूटियों और दवाओं में कोई ज्ञात टकराव नहीं (${r.rules_checked} स्वीकृत नियमों से जाँचा)।`)}</Empty>}
      {(r.herbs_detected.length > 0 || r.medicines_detected.length > 0) && <p className="sk-detected">
        {T(hi, 'Recognised on the record: ', 'रिकॉर्ड में पहचाने गए: ')}{[...r.herbs_detected, ...r.medicines_detected].join(', ')}</p>}
    </>}
    <form className="sk-ask" onSubmit={ask}>
      <label htmlFor={`sk-q-${patientId}`}>{T(hi, `Thinking of starting a herb or home remedy? Check it against ${name ? `${name}'s` : 'the'} medicines.`, `कोई जड़ी-बूटी या घरेलू उपाय शुरू करने वाले हैं? ${name ? `${name} की` : ''} दवाओं के साथ जाँचें।`)}</label>
      <div><input id={`sk-q-${patientId}`} value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder={T(hi, 'e.g. Ashwagandha, mulethi, giloy juice', 'जैसे अश्वगंधा, मुलेठी, गिलोय रस')} />
        <button className="primary-btn" disabled={busy || text.trim().length < 2}>{busy ? T(hi, 'Checking…', 'जाँच रहे हैं…') : T(hi, 'Check', 'जाँचें')}</button></div>
    </form>
    <ErrorNote error={error} />
    {asked && <div className="sk-asked" aria-live="polite">
      {asked.findings.length ? asked.findings.map((f) => <FindingCard key={f.rule_id} f={f} hi={hi} />)
        : <p className="sk-clear"><Icon name="check" size={16} />{T(hi, `No known clash for “${asked.text}” in the ${asked.checked} approved rules. That doesn't prove it's safe: ask the Vaidya before starting anything new.`, `“${asked.text}” का ${asked.checked} स्वीकृत नियमों में कोई ज्ञात टकराव नहीं मिला। इसका मतलब पक्का सुरक्षित होना नहीं है: कुछ नया शुरू करने से पहले वैद्य से पूछें।`)}</p>}
    </div>}
    <p className="sk-fine">{T(hi, 'Suraksha checks a list of known interactions that a Vaidya has reviewed. It cannot catch everything. Always tell the doctor about every herb, churna, kadha and medicine.', 'सुरक्षा उन ज्ञात टकरावों की सूची से जाँचता है जिन्हें वैद्य ने जाँचा है। यह सब कुछ नहीं पकड़ सकता। हर जड़ी-बूटी, चूर्ण, काढ़ा और दवा के बारे में डॉक्टर को ज़रूर बताएँ।')}</p>
  </section>
}

/* ------------------------------------------------------------------ Vaidya: rule sign-off */
const RULE_TABS = [['draft', 'Needs review'], ['approved', 'Approved'], ['retired', 'Retired']]
const EDITABLE = [['effect_en', 'What happens (English)'], ['effect_hi', 'What happens (Hindi)'], ['advice_en', 'Advice (English)'],
  ['advice_hi', 'Advice (Hindi)'], ['watch_en', 'Watch for (English)'], ['watch_hi', 'Watch for (Hindi)'],
  ['explanation_en', 'AyurParam explanation (English)'], ['explanation_hi', 'AyurParam explanation (Hindi)']]

function RuleCard({ rule, onChanged }) {
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null)
  const run = async (key, fn) => {
    setBusy(key); setError(null)
    try { await fn(); setEditing(false); onChanged() } catch (err) { setError(err) } finally { setBusy(null) }
  }
  const startEdit = () => { setForm(Object.fromEntries([...EDITABLE.map(([k]) => [k, rule[k] || '']), ['severity', rule.severity], ['herb_aliases', rule.herb_aliases.join(', ')], ['drug_aliases', rule.drug_aliases.join(', ')]])); setEditing(true) }
  const save = () => run('save', () => {
    const body = { expected_version: rule.version, severity: form.severity,
      herb_aliases: form.herb_aliases.split(',').map((s) => s.trim()).filter(Boolean),
      drug_aliases: form.drug_aliases.split(',').map((s) => s.trim()).filter(Boolean) }
    for (const [k] of EDITABLE) if ((form[k] || '') !== (rule[k] || '') && form[k].trim()) body[k] = form[k].trim()
    return api.editRule(rule.rule_id, body)
  })
  const [sevEn, , tone] = SEV[rule.severity]
  const draft = rule.status === 'draft'
  return <article className={`panel sr-rule ${rule.status}`}>
    <div className="sr-head">
      <div><h3>{rule.herb} <span>+</span> {rule.drug_class}</h3><p className="sr-hi">{rule.herb_hi} + {rule.drug_class_hi}</p></div>
      <div className="sr-pills"><Pill tone={tone}>{sevEn}</Pill><Pill tone={draft ? 'gold' : rule.status === 'approved' ? 'green' : undefined}>{rule.status === 'draft' ? 'Draft' : rule.status === 'approved' ? 'Approved' : 'Retired'}</Pill><small>v{rule.version}</small></div>
    </div>
    {!editing ? <div className="sr-body">
      <div className="sr-cols">
        <div><h4>English</h4><p>{rule.effect_en}</p><p><b>{rule.advice_en}</b></p>{rule.watch_en && <p className="sr-watch">Watch for: {rule.watch_en}</p>}</div>
        <div lang="hi"><h4>हिन्दी</h4><p>{rule.effect_hi}</p><p><b>{rule.advice_hi}</b></p>{rule.watch_hi && <p className="sr-watch">ध्यान दें: {rule.watch_hi}</p>}</div>
      </div>
      <p className="sr-aliases"><b>Matches herbs:</b> {rule.herb_aliases.join(', ')}<br /><b>Matches medicines:</b> {rule.drug_aliases.join(', ')}</p>
      <div className="sr-expl">
        <h4>AyurParam explanation for families</h4>
        {rule.explanation_en || rule.explanation_hi ? <>
          {rule.explanation_en && <p>{rule.explanation_en}</p>}
          {rule.explanation_hi && <p lang="hi">{rule.explanation_hi}</p>}
          <small>{rule.explanation_model} · {rule.explained_at ? timeAgo(rule.explained_at) : ''}{rule.explanation_citations?.length ? ` · checked against: ${rule.explanation_citations.map((c) => c.work || c.source_id).join('; ')}` : ''}</small>
        </> : <p className="sr-none">None yet. Families will see the rule text only.</p>}
        {draft && <button className="secondary-btn" disabled={!!busy} onClick={() => run('explain', () => api.explainRule(rule.rule_id, rule.version))}>
          {busy === 'explain' ? 'AyurParam is writing… (up to a minute)' : rule.explanation_en ? 'Regenerate with AyurParam' : 'Explain with AyurParam'}</button>}
      </div>
      <footer className="sr-sources">Sources: {rule.sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.title}</a>)}</footer>
      {rule.status === 'approved' && <p className="sr-signed"><Icon name="check" size={16} />Approved by {rule.approved_by_name || 'a Vaidya'} {rule.approved_at ? timeAgo(rule.approved_at) : ''}{rule.reviewer_note ? ` · “${rule.reviewer_note}”` : ''}</p>}
    </div> : <div className="sr-edit profile-fields">
      <label>Severity<select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}><option value="high">High risk</option><option value="moderate">Use caution</option><option value="low">Be aware</option></select></label>
      <label className="profile-wide">Herb names to match (comma-separated)<input value={form.herb_aliases} onChange={(e) => setForm({ ...form, herb_aliases: e.target.value })} /></label>
      <label className="profile-wide">Medicine names to match (comma-separated)<input value={form.drug_aliases} onChange={(e) => setForm({ ...form, drug_aliases: e.target.value })} /></label>
      {EDITABLE.map(([k, l]) => <label key={k} className="profile-wide">{l}<textarea lang={k.endsWith('_hi') ? 'hi' : 'en'} value={form[k]} maxLength={k.startsWith('explanation') ? 1500 : 600} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></label>)}
    </div>}
    <ErrorNote error={error} />
    <div className="sr-actions">
      {editing ? <><button className="secondary-btn" onClick={() => setEditing(false)}>Cancel</button><button className="primary-btn" disabled={!!busy} onClick={save}>{busy === 'save' ? 'Saving…' : 'Save draft'}</button></> : <>
        {draft && <button className="secondary-btn" onClick={startEdit}>Edit</button>}
        <input className="sr-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="Note for the record (optional)" aria-label="Note for the record" />
        {draft && <button className="primary-btn" disabled={!!busy} onClick={() => run('approve', () => api.approveRule(rule.rule_id, rule.version, note.trim()))}>Approve for families <Icon name="check" size={16} /></button>}
        {rule.status !== 'draft' && <button className="secondary-btn" disabled={!!busy} onClick={() => run('draft', () => api.ruleToDraft(rule.rule_id, rule.version, note.trim()))}>Move back to draft</button>}
        {rule.status !== 'retired' && <button className="reject-btn" disabled={!!busy} onClick={() => run('retire', () => api.retireRule(rule.rule_id, rule.version, note.trim()))}>Retire</button>}
      </>}
    </div>
  </article>
}

export function SurakshaRules({ header }) {
  const rules = useLoad(() => api.surakshaRules(), 'all')
  const [tab, setTab] = useState('draft')
  const all = rules.data || []
  const shown = all.filter((r) => r.status === tab)
  return <>
    <WorkspaceHeader title="Suraksha rules" subtitle="Herb and medicine interactions. Families only see rules you approve." {...header} />
    <div className="live-note" data-tour="suraksha-rules">Each rule was drafted from the linked references. Check the clinical content, the Hindi and the names it matches, then approve. AyurParam can write a plain-language explanation for families; it is only shown once you approve the rule.</div>
    <div className="sr-tabs" role="tablist">{RULE_TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{l} <span>{all.filter((r) => r.status === k).length}</span></button>)}</div>
    <ErrorNote error={rules.error} onRetry={rules.reload} />
    {!rules.data && !rules.error && <Skeleton variant="panel" />}
    {rules.data && !shown.length && <Empty>{tab === 'draft' ? 'Nothing waiting for review.' : tab === 'approved' ? 'No approved rules yet. Families get no Suraksha warnings until you approve some.' : 'No retired rules.'}</Empty>}
    <div className="sr-list">{shown.map((r) => <RuleCard key={`${r.rule_id}:${r.version}`} rule={r} onChanged={rules.reload} />)}</div>
  </>
}
