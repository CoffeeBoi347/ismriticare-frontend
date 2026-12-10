// Structured assessments: ADL, cognitive screen, Prakriti (about the patient) and the caregiver's own
// burnout check (private). Answers go to the server, which scores them and flags worrying changes to the Vaidya.
import { useState } from 'react'
import { api } from './api'
import { useLoad } from './hooks'
import { friendlyDate } from './labels'
import { Empty, ErrorNote, Icon, PatientSelector, Pill, Skeleton, WorkspaceHeader } from './ui'
import { SuccessMark } from './viz'
import {
  ADL_BANDS, ADL_ITEMS, ADL_LEVELS, COG_BANDS, COG_MODES, COG_SECTIONS, DOSHAS, PRAKRITI_ITEMS,
  PHQ9_BANDS, PHQ9_DIFFICULTY, PHQ9_DIFFICULTY_Q, PHQ9_GRADE_HELP, PHQ9_GRADES, PHQ9_ITEMS,
  STRAIN_BANDS, STRAIN_ITEMS, STRAIN_SCALE,
} from './assessmentData'
import { ProgressChart, ScheduleControl } from './progress'
import { CounsellingCard } from './counselling'

const T = (hi, en, hindi) => (hi ? hindi : en)
const pick = (pair, hi) => (Array.isArray(pair) ? pair[hi ? 1 : 0] : hi ? pair.hi : pair.en)

// Score zones, low to high, as [from, to, band]. Mirrors services/assessments.py.
const ZONES = {
  adl: { max: 14, bands: ADL_BANDS, zones: [[0, 4, 'heavy_help'], [5, 8, 'moderate_help'], [9, 12, 'mild_help'], [13, 14, 'independent']] },
  cognitive: { max: 30, bands: COG_BANDS, zones: [[0, 9, 'possible_severe'], [10, 17, 'possible_moderate'], [18, 25, 'possible_mild'], [26, 30, 'expected_range']] },
  caregiver_strain: { max: 48, bands: STRAIN_BANDS, zones: [[0, 10, 'low'], [11, 20, 'mild_moderate'], [21, 48, 'high']] },
  phq9: { max: 27, bands: PHQ9_BANDS, zones: [[0, 4, 'minimal'], [5, 9, 'mild'], [10, 14, 'moderate'], [15, 19, 'moderately_severe'], [20, 27, 'severe']] },
}

const TOOL_META = {
  adl: { icon: 'check', en: 'Daily living (ADL)', hi: 'रोज़मर्रा के काम (ADL)', who: ['You rate what you see · 5 min', 'आप जो देखते हैं, वही चुनें · 5 मिनट'], what: ['Bathing, dressing, toilet, walking, eating: how much help is needed.', 'नहाना, कपड़े, शौचालय, चलना, खाना: कितनी मदद चाहिए।'] },
  cognitive: { icon: 'chat', en: 'Memory and thinking screen', hi: 'याददाश्त और सोच की जाँच', who: ['You ask them the questions · 10–15 min', 'आप उनसे सवाल पूछें · 10–15 मिनट'], what: ['30 short questions on orientation, memory, attention, language and drawing.', 'समय-स्थान, याददाश्त, ध्यान, भाषा और चित्र पर 30 छोटे सवाल।'] },
  prakriti: { icon: 'heart', en: 'Prakriti (constitution)', hi: 'प्रकृति (शरीर-स्वभाव)', who: ['About their usual self in their 30s–40s · 5 min', 'उनके 30–40 की उम्र वाले सामान्य स्वभाव के बारे में · 5 मिनट'], what: ['Vata, Pitta, Kapha balance. Helps the Vaidya plan diet and routine.', 'वात, पित्त, कफ का संतुलन। वैद्य को आहार और दिनचर्या तय करने में मदद।'] },
  phq9: { icon: 'mood', en: 'Mood check (PHQ-9)', hi: 'मन की जाँच (PHQ-9)', who: ['You describe the last 2 weeks · 5 min', 'पिछले 2 हफ़्तों के बारे में आप बताएँ · 5 मिनट'], what: ['9 signs of low mood. Depression is common in older people and treatable.', 'उदासी के 9 लक्षण। बुज़ुर्गों में डिप्रेशन आम है और इसका इलाज होता है।'] },
  caregiver_strain: { icon: 'user', en: 'How are you holding up?', hi: 'आप कैसे हैं?', who: ['Only you can see this · 3 min', 'यह सिर्फ़ आप देख सकते हैं · 3 मिनट'], what: ['12 questions on the strain of caregiving, with ideas for support.', 'देखभाल के बोझ पर 12 सवाल, और मदद के सुझाव।'] },
}

const bandOf = (kind, band) => (kind === 'prakriti' ? null : ZONES[kind]?.bands[band])
const bandName = (kind, a, hi) => kind === 'prakriti' ? prakritiLabel(a.result, hi) : pick(bandOf(kind, a.band) || { en: a.band, hi: a.band }, hi)

function prakritiLabel(result, hi) {
  const name = (k) => pick(DOSHAS.find((d) => d.key === k), hi)
  const dom = result?.dominant || []
  if (dom.length === 1) return T(hi, `${name(dom[0])} constitution`, `${name(dom[0])} प्रकृति`)
  if (dom.length === 2) return T(hi, `${name(dom[0])}-${name(dom[1])} constitution`, `${name(dom[0])}-${name(dom[1])} प्रकृति`)
  return T(hi, 'Balanced three-dosha constitution', 'सम त्रिदोषज प्रकृति')
}

/* ------------------------------------------------------------------ small visual pieces */
export function BandMeter({ kind, score, hi }) {
  const z = ZONES[kind]
  const n = z.max + 1
  return <div className="as-meter" role="img" aria-label={`${score} / ${z.max}`}>
    <div className="as-meter-track">{z.zones.map(([from, to, band]) => <span key={band} className={`as-zone tone-${z.bands[band].tone}`} style={{ flexGrow: to - from + 1 }} title={pick(z.bands[band], hi)} />)}</div>
    <i className="as-meter-mark" style={{ left: `${((score + 0.5) / n) * 100}%` }} />
    <div className="as-meter-scale">{z.zones.map(([from, to, band]) => <small key={band} style={{ flexGrow: to - from + 1 }}>{from}–{to}</small>)}</div>
  </div>
}

export function DoshaBars({ counts, hi }) {
  return <div className="as-dosha">{DOSHAS.map((d) => <div key={d.key} className={`as-dosha-row ${d.key}`}>
    <span>{pick(d, hi)}</span>
    <div className="as-dosha-track"><i style={{ width: `${((counts?.[d.key] || 0) / 15) * 100}%` }} /></div>
    <b>{counts?.[d.key] || 0}<small>/15</small></b>
  </div>)}</div>
}

function Change({ result, hi, worseUp = false }) {
  if (result?.change == null) return null
  const c = result.change
  const word = c === 0 ? T(hi, 'No change', 'कोई बदलाव नहीं') : c > 0 ? T(hi, `Up ${c}`, `${c} बढ़ा`) : T(hi, `Down ${-c}`, `${-c} घटा`)
  const worse = worseUp ? c > 0 : c < 0
  return <span className={`as-change ${c === 0 ? '' : worse ? 'down' : 'up'}`}>{word} {T(hi, `since last time (was ${result.previous_score})`, `पिछली बार से (पहले ${result.previous_score})`)}</span>
}

/* ------------------------------------------------------------------ result */
export function AssessmentResult({ a, hi, audience = 'caregiver' }) {
  const r = a.result || {}
  return <div className="as-result">
    {a.kind === 'prakriti' ? <>
      <h3 className="as-band">{prakritiLabel(r, hi)}</h3>
      <DoshaBars counts={r.counts} hi={hi} />
      {r.vata_strong && <p className="as-note">{audience === 'vaidya'
        ? 'Vata is strong here, so the natural age-related rise in Vata will be amplified. Consider this in diet, oleation and Basti planning (A.H. Sutra 13).'
        : T(hi, 'Vata is strong in this constitution, and Vata naturally rises with age. Your Vaidya will take this into account for diet and routine.', 'इस प्रकृति में वात प्रबल है, और उम्र के साथ वात स्वाभाविक रूप से बढ़ता है। वैद्य आहार और दिनचर्या में इसका ध्यान रखेंगे।')}</p>}
      <p className="as-fine">{T(hi, 'Answers describe the lifelong tendency (Prakriti), not the current imbalance (Vikriti). The Vaidya confirms it in person.', 'जवाब जीवनभर की प्रवृत्ति (प्रकृति) बताते हैं, अभी का असंतुलन (विकृति) नहीं। वैद्य इसकी पुष्टि करेंगे।')}</p>
    </> : <>
      <div className="as-score"><b>{a.score}</b><span>/ {a.max_score}</span><h3 className={`as-band tone-${bandOf(a.kind, a.band)?.tone}`}>{bandName(a.kind, a, hi)}</h3></div>
      <BandMeter kind={a.kind} score={a.score} hi={hi} />
      <Change result={r} hi={hi} worseUp={a.kind === 'phq9'} />
      {a.kind === 'phq9' && <Phq9Advice a={a} hi={hi} audience={audience} />}
      {a.kind === 'adl' && <p className="as-lead">{pick(ADL_BANDS[a.band].advice, hi)}</p>}
      {a.kind === 'cognitive' && <>
        <div className="as-sections">{COG_SECTIONS.map((s) => <div key={s.key}><span>{pick(s, hi)}</span><b>{r.sections?.[s.key]?.score ?? '–'}/{r.sections?.[s.key]?.max ?? s.items.length}</b></div>)}</div>
        {(r.alternates_used > 0 || r.cued_points > 0 || r.declined > 0) && <p className="as-note">{[
          r.alternates_used > 0 && T(hi, `${r.alternates_used} alternate questions used`, `${r.alternates_used} वैकल्पिक सवाल`),
          r.cued_points > 0 && T(hi, `${r.cued_points} points from cued help`, `${r.cued_points} अंक संकेत की मदद से`),
          r.declined > 0 && T(hi, `${r.declined} declined`, `${r.declined} छोड़े`),
        ].filter(Boolean).join(' · ')}. {T(hi, 'Read the score with more care when many cues were needed.', 'ज़्यादा संकेत लगे हों तो स्कोर को सावधानी से देखें।')}</p>}
        <p className="as-fine">{T(hi, 'An original screening aid, not the MoCA. It is not validated and cannot diagnose dementia. Poor sleep, low mood, infection, medicines, hearing or eyesight, and schooling can all lower a score.', 'यह एक मूल स्क्रीनिंग साधन है, MoCA नहीं। यह प्रमाणित नहीं है और डिमेंशिया का निदान नहीं कर सकता। नींद, उदासी, संक्रमण, दवाएँ, सुनने-देखने की दिक्कत और पढ़ाई भी स्कोर कम कर सकते हैं।')}</p>
      </>}
      {a.kind === 'caregiver_strain' && <StrainAdvice band={a.band} hi={hi} />}
    </>}
    {r.flag && a.kind === 'phq9' && <div className="as-flag"><Icon name="shield" size={18} /><p>{audience === 'vaidya'
      ? ({ self_harm_risk: 'URGENT: the caregiver reported talk of death or self-harm (question 9). Contact the family today.', mood_follow_up: 'Flagged for review: mood score reached the follow-up range (10+).', mood_worse: `Flagged for review: mood score up ${r.change} since the last check.` })[r.flag]
      : T(hi, 'This result has been sent to the Vaidya to review.', 'यह नतीजा वैद्य को समीक्षा के लिए भेजा गया है।')}</p></div>}
    {r.flag && a.kind !== 'phq9' && <div className="as-flag"><Icon name="shield" size={18} /><p>{audience === 'vaidya' ? (r.flag === 'significant_drop'
      ? `Flagged for Vaidya review: a drop of ${-r.change} points since the last check.`
      : 'Flagged for Vaidya review: score in the severe range.') : r.flag === 'significant_drop'
      ? T(hi, 'This is a clear drop since the last check, so it has been sent to the Vaidya to review.', 'पिछली जाँच से यह साफ़ गिरावट है, इसलिए इसे वैद्य को समीक्षा के लिए भेजा गया है।')
      : T(hi, 'This result has been sent to the Vaidya to review.', 'यह नतीजा वैद्य को समीक्षा के लिए भेजा गया है।')}</p></div>}
    {a.notes && <p className="as-notes">“{a.notes}”</p>}
  </div>
}

function CrisisBox({ hi, strong }) {
  return <div className={`as-crisis ${strong ? 'strong' : ''}`} role={strong ? 'alert' : undefined}>
    <Icon name="alert" size={20} />
    <div>
      <b>{T(hi, 'Act now: stay with them and get help today', 'अभी कदम उठाएँ: उनके साथ रहें और आज ही मदद लें')}</b>
      <p>{T(hi, 'Don’t leave them alone. Remove medicines, blades and ropes from reach. Call their doctor, or one of these:', 'उन्हें अकेला न छोड़ें। दवाएँ, ब्लेड और रस्सी पहुँच से दूर रखें। उनके डॉक्टर को, या इनमें से किसी को कॉल करें:')}</p>
      <div className="as-crisis-calls">
        <a href="tel:14416"><Icon name="phone" size={16} />{T(hi, 'Tele-MANAS 14416 (free, 24×7)', 'टेली-मानस 14416 (मुफ़्त, 24×7)')}</a>
        <a href="tel:112"><Icon name="phone" size={16} />{T(hi, 'Emergency 112', 'आपातकाल 112')}</a>
      </div>
    </div>
  </div>
}

function Phq9Advice({ a, hi, audience }) {
  const r = a.result || {}
  const tags = [
    r.early_positive && T(hi, 'Early screen positive (Q1+Q2 ≥ 3)', 'शुरुआती जाँच पॉज़िटिव (Q1+Q2 ≥ 3)'),
    r.major_pattern && T(hi, 'Pattern of major depression', 'गंभीर डिप्रेशन का पैटर्न'),
    r.difficulty != null && `${T(hi, 'Daily life', 'रोज़ का जीवन')}: ${pick(PHQ9_DIFFICULTY[r.difficulty], hi).toLowerCase()}`,
  ].filter(Boolean)
  return <>
    {r.self_harm && <CrisisBox hi={hi} strong />}
    {tags.length > 0 && <div className="as-tags">{tags.map((t) => <span key={t}>{t}</span>)}</div>}
    {audience !== 'vaidya' && <p className="as-lead">{pick(PHQ9_BANDS[a.band]?.advice || ['', ''], hi)}</p>}
    <p className="as-fine">{T(hi, 'A screening aid filled in by the caregiver, not a diagnosis. Pain, thyroid, some medicines, dementia and recent loss can raise the score. A doctor should also talk with them when possible.', 'देखभालकर्ता द्वारा भरी गई जाँच, निदान नहीं। दर्द, थायरॉइड, कुछ दवाएँ, डिमेंशिया और हाल का दुःख भी स्कोर बढ़ा सकते हैं। हो सके तो डॉक्टर उनसे भी बात करें।')}</p>
  </>
}

function StrainAdvice({ band, hi }) {
  const b = STRAIN_BANDS[band]
  return <>
    <p className="as-lead">{pick(b.lead, hi)}</p>
    <ul className="as-tips">{b.tips.map((t) => <li key={t[0]}>{pick(t, hi)}</li>)}</ul>
    {band !== 'low' && <a className="as-helpline" href="tel:14416"><Icon name="phone" size={18} /><span><b>{T(hi, 'Tele-MANAS: call 14416', 'टेली-मानस: 14416 पर कॉल करें')}</b>{T(hi, 'Free, 24×7 counselling from the Government of India, in your language. Also 1-800-891-4416.', 'भारत सरकार की मुफ़्त, 24×7 परामर्श सेवा, आपकी भाषा में। 1-800-891-4416 भी।')}</span></a>}
  </>
}

/* ------------------------------------------------------------------ forms */
function Progress({ done, total, hi }) {
  return <div className="as-progress"><div><i style={{ width: `${(done / total) * 100}%` }} /></div><span>{T(hi, `${done} of ${total} answered`, `${total} में से ${done} जवाब`)}</span></div>
}

function FormFooter({ hi, ready, busy, error, onCancel, onSave, children }) {
  return <div className="as-footer">
    {children}
    <ErrorNote error={error} />
    <div className="live-actions"><button className="secondary-btn" type="button" onClick={onCancel}>{T(hi, 'Cancel', 'रद्द करें')}</button><button className="primary-btn" type="button" disabled={!ready || busy} onClick={onSave}>{busy ? T(hi, 'Saving…', 'सहेजा जा रहा है…') : T(hi, 'Save result', 'नतीजा सहेजें')}<Icon name="arrow" size={17} /></button></div>
  </div>
}

function Notes({ hi, value, onChange }) {
  return <label className="as-notes-field">{T(hi, 'Notes', 'टिप्पणी')} <small>{T(hi, 'Optional', 'वैकल्पिक')}</small><textarea value={value} maxLength={2000} onChange={(e) => onChange(e.target.value)} placeholder={T(hi, 'Anything that affected today: tired, unwell, new medicine…', 'आज कुछ असर डाल रहा हो: थकान, तबीयत, नई दवा…')} /></label>
}

function AdlForm({ hi, onSave, ...f }) {
  const [ans, setAns] = useState(Array(7).fill(null))
  const [notes, setNotes] = useState('')
  const done = ans.filter((x) => x != null).length
  return <div className="as-form">
    <Progress done={done} total={7} hi={hi} />
    {ADL_ITEMS.map((it, i) => <fieldset key={it.en} className="as-item">
      <legend>{i + 1}. {pick(it, hi)}</legend>
      <div className="as-options">{ADL_LEVELS.map((l, k) => <button type="button" key={l.v} className={ans[i] === l.v ? 'selected' : ''} aria-pressed={ans[i] === l.v} onClick={() => setAns((a) => a.map((x, j) => (j === i ? l.v : x)))}><b>{pick(l, hi)}</b><span>{pick(it.d[k], hi)}</span></button>)}</div>
      <details><summary>{T(hi, 'Tip for rating', 'चुनने में मदद')}</summary><p>{pick(it.tip, hi)}</p></details>
    </fieldset>)}
    <FormFooter hi={hi} ready={done === 7} {...f} onSave={() => onSave(ans, notes, 'caregiver')}><Notes hi={hi} value={notes} onChange={setNotes} /></FormFooter>
  </div>
}

function CognitiveForm({ hi, onSave, ...f }) {
  const flat = COG_SECTIONS.flatMap((s) => s.items)
  const [st, setSt] = useState(() => flat.map(() => ({ correct: false, mode: 0, declined: false })))
  const [notes, setNotes] = useState('')
  const set = (i, patch) => setSt((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const total = st.filter((x) => x.correct && !x.declined).length
  let n = 0
  return <div className="as-form">
    <div className="as-callout">
      <p><b>{T(hi, 'Before you start:', 'शुरू करने से पहले:')}</b> {T(hi, 'quiet room, glasses and hearing aid on. Keep a pencil, paper, a watch, a key and a drawing of a cube ready. Don’t say “wrong”; just say thank you and move on. If they’re tired, upset or unwell, stop and try another day.', 'शांत कमरा, चश्मा और सुनने की मशीन लगी हो। पेंसिल, कागज़, घड़ी, चाबी और घन (cube) का चित्र तैयार रखें। “गलत” न कहें, धन्यवाद कहकर आगे बढ़ें। थके, परेशान या बीमार हों तो रोकें और किसी और दिन करें।')}</p>
      <p>{T(hi, 'If they don’t understand, tap “Ask another way” for a rephrased, then an easier cued version. Tick “Declined” if they can’t or won’t try (scores 0).', 'समझ न आए तो “दूसरे तरीके से पूछें” दबाएँ: पहले आसान शब्दों में, फिर संकेत के साथ। कोशिश न कर पाएँ तो “छोड़ा” चुनें (0 अंक)।')}</p>
      {hi && <p className="as-fine">प्रश्न अभी अंग्रेज़ी में हैं; हिंदी शब्द-सूची की नैदानिक समीक्षा बाकी है। आप प्रश्न अपनी भाषा में पूछ सकते हैं।</p>}
    </div>
    {COG_SECTIONS.map((s) => <fieldset key={s.key} className="as-section">
      <legend>{pick(s, hi)} <small>{s.items.reduce((acc, _, k) => acc + (st[n + k]?.correct && !st[n + k]?.declined ? 1 : 0), 0)}/{s.items.length}</small></legend>
      {s.hint && <p className="as-hint">{s.hint}</p>}
      {s.items.map((t) => { const i = n++; const x = st[i]; return <div key={t[0]} className={`as-cog ${x.declined ? 'declined' : ''}`}>
        <label className="as-check"><input type="checkbox" checked={x.correct && !x.declined} disabled={x.declined} onChange={(e) => set(i, { correct: e.target.checked })} /><span>{t[0]}</span></label>
        {x.mode > 0 && <p className={`as-alt ${x.mode === 2 ? 'cued' : ''}`}><b>{COG_MODES[x.mode]}</b>{t[x.mode]}</p>}
        <div className="as-cog-ctl">
          <button type="button" className="text-btn" onClick={() => set(i, { mode: (x.mode + 1) % 3 })}>{x.mode === 0 ? T(hi, 'Ask another way', 'दूसरे तरीके से पूछें') : x.mode === 1 ? T(hi, 'Still stuck? Easier, cued', 'फिर भी मुश्किल? संकेत के साथ') : T(hi, 'Back to original', 'मूल सवाल पर लौटें')}</button>
          <label><input type="checkbox" checked={x.declined} onChange={(e) => set(i, { declined: e.target.checked })} /> {T(hi, 'Declined / unable', 'छोड़ा / नहीं कर पाए')}</label>
        </div>
      </div> })}
    </fieldset>)}
    <FormFooter hi={hi} ready busy={f.busy} error={f.error} onCancel={f.onCancel} onSave={() => onSave(st, notes, 'patient')}>
      <div className="as-live"><b>{total}</b><span>/ 30</span><BandMeter kind="cognitive" score={total} hi={hi} /></div>
      <Notes hi={hi} value={notes} onChange={setNotes} />
    </FormFooter>
  </div>
}

function PrakritiForm({ hi, onSave, ...f }) {
  const [ans, setAns] = useState(Array(15).fill(null))
  const [notes, setNotes] = useState('')
  const done = ans.filter((x) => x != null).length
  return <div className="as-form">
    <div className="as-callout"><p>{T(hi, 'Think of their usual self in their 30s and 40s, before illness or old age changed it. Pick the closest of the three.', 'उनके 30–40 की उम्र वाले सामान्य स्वभाव के बारे में सोचें, बीमारी या बुढ़ापे के बदलाव से पहले। तीनों में से सबसे नज़दीकी चुनें।')}</p></div>
    <Progress done={done} total={15} hi={hi} />
    {PRAKRITI_ITEMS.map((it, i) => <fieldset key={it.en} className="as-item">
      <legend>{i + 1}. {pick(it, hi)} <small className="as-ref">{it.ref}</small></legend>
      <div className="as-options">{it.o.map((o, k) => <button type="button" key={o[0]} className={ans[i] === k ? 'selected' : ''} aria-pressed={ans[i] === k} onClick={() => setAns((a) => a.map((x, j) => (j === i ? (x === k ? null : k) : x)))}><b>{'ABC'[k]}</b><span>{pick(o, hi)}</span></button>)}</div>
    </fieldset>)}
    <FormFooter hi={hi} ready={done === 15} {...f} onSave={() => onSave(ans, notes, 'caregiver')}><Notes hi={hi} value={notes} onChange={setNotes} /></FormFooter>
  </div>
}

function StrainForm({ hi, onSave, ...f }) {
  const [ans, setAns] = useState(Array(12).fill(null))
  const done = ans.filter((x) => x != null).length
  return <div className="as-form">
    <div className="as-callout private"><Icon name="shield" size={18} /><p>{T(hi, 'This check is about you, not the patient. Only you can see the answers and the result. They are not shared with the Vaidya or your family.', 'यह जाँच आपके बारे में है, मरीज़ के नहीं। जवाब और नतीजा सिर्फ़ आप देख सकते हैं। ये वैद्य या परिवार के साथ साझा नहीं होते।')}</p></div>
    <Progress done={done} total={12} hi={hi} />
    {STRAIN_ITEMS.map((q, i) => <fieldset key={q[0]} className="as-item">
      <legend>{i + 1}. {pick(q, hi)}</legend>
      <div className="as-scale">{STRAIN_SCALE.map((l, v) => <button type="button" key={l[0]} className={ans[i] === v ? 'selected' : ''} aria-pressed={ans[i] === v} onClick={() => setAns((a) => a.map((x, j) => (j === i ? v : x)))}>{pick(l, hi)}</button>)}</div>
    </fieldset>)}
    <FormFooter hi={hi} ready={done === 12} {...f} onSave={() => onSave(ans)} />
  </div>
}

function Phq9Form({ hi, onSave, ...f }) {
  const [ans, setAns] = useState(Array(9).fill(null))
  const [diff, setDiff] = useState(null)
  const [notes, setNotes] = useState('')
  const done = ans.filter((x) => x != null).length
  const total = ans.reduce((sum, v) => sum + (v || 0), 0)
  const set = (i, v) => setAns((a) => a.map((x, j) => (j === i ? v : x)))
  return <div className="as-form">
    <div className="as-callout"><Icon name="mood" size={18} /><p>{T(hi, 'Think about what you have seen over the last 2 weeks. If you are torn between two grades, pick the lower one and tell the doctor about your worry.', 'पिछले 2 हफ़्तों में जो देखा, उसके बारे में सोचें। दो विकल्पों में उलझन हो तो कम वाला चुनें और अपनी चिंता डॉक्टर को बताएँ।')}</p></div>
    <Progress done={done} total={9} hi={hi} />
    <ul className="as-grade-key">{PHQ9_GRADES.map((g, v) => <li key={g[0]}><b>{v} {pick(g, hi)}</b> {pick(PHQ9_GRADE_HELP[v], hi)}</li>)}</ul>
    {PHQ9_ITEMS.map((q, i) => <fieldset key={q[0][0]} className={`as-item ${i === 8 ? 'q9' : ''}`}>
      <legend>{i + 1}. {pick(q, hi)[0]}<small>{pick(q, hi)[1]}</small></legend>
      <div className="as-scale four">{PHQ9_GRADES.map((g, v) => <button type="button" key={g[0]} className={ans[i] === v ? 'selected' : ''} aria-pressed={ans[i] === v} onClick={() => set(i, v)}><b>{v}</b> {pick(g, hi)}</button>)}</div>
      {i === 8 && ans[8] > 0 && <CrisisBox hi={hi} strong />}
    </fieldset>)}
    <fieldset className="as-item muted">
      <legend>{pick(PHQ9_DIFFICULTY_Q, hi)}<small>{T(hi, 'Not added to the score', 'स्कोर में नहीं जुड़ता')}</small></legend>
      <div className="as-scale four">{PHQ9_DIFFICULTY.map((g, v) => <button type="button" key={g[0]} className={diff === v ? 'selected' : ''} aria-pressed={diff === v} onClick={() => setDiff(v)}>{pick(g, hi)}</button>)}</div>
    </fieldset>
    <FormFooter hi={hi} ready={done === 9} {...f} onSave={() => onSave(diff == null ? ans : [...ans, diff], notes, 'caregiver')}>
      <p className="as-running">{T(hi, `Running total: ${total} / 27`, `अभी तक का योग: ${total} / 27`)}</p>
      <Notes hi={hi} value={notes} onChange={setNotes} />
    </FormFooter>
  </div>
}

const FORMS = { phq9: Phq9Form, adl: AdlForm, cognitive: CognitiveForm, prakriti: PrakritiForm, caregiver_strain: StrainForm }

/* ------------------------------------------------------------------ runner: form → save → result */
function Runner({ kind, hi, patientId, audience, onDone, onCancel }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(null)
  const Form = FORMS[kind]
  const save = async (answers, notes, respondent) => {
    setBusy(true); setError(null)
    try {
      const a = kind === 'caregiver_strain'
        ? await api.createCaregiverCheck(answers)
        : await api.createAssessment(patientId, { kind, answers, respondent, notes: notes?.trim() || null })
      setSaved(a); onDone?.(a)
      window.scrollTo?.({ top: 0, behavior: 'smooth' })
    } catch (err) { setError(err) } finally { setBusy(false) }
  }
  if (saved) return <section className="panel as-panel as-saved">
    <SuccessMark />
    <AssessmentResult a={saved} hi={hi} audience={audience} />
    <button className="primary-btn" onClick={onCancel}>{T(hi, 'Done', 'हो गया')}</button>
  </section>
  return <section className="panel as-panel">
    <div className="as-runner-head"><span className="as-icon"><Icon name={TOOL_META[kind].icon} /></span><div><h2>{pick(TOOL_META[kind], hi)}</h2><p>{pick(TOOL_META[kind].who, hi)}</p></div></div>
    <Form hi={hi} busy={busy} error={error} onCancel={onCancel} onSave={save} />
  </section>
}

/* ------------------------------------------------------------------ history */
function History({ kind, items, hi }) {
  if (!items.length) return null
  return <ol className="as-history">{items.map((a) => <li key={a.assessment_id}>
    <time>{friendlyDate(a.taken_on, hi)}</time>
    <span className="as-history-band">{kind === 'prakriti' ? prakritiLabel(a.result, hi) : <><b>{a.score}</b>/{a.max_score} · {bandName(kind, a, hi)}</>}</span>
    {a.result?.flag && <Pill tone="gold">{T(hi, 'Sent to Vaidya', 'वैद्य को भेजा')}</Pill>}
    {a.respondent === 'vaidya' && <Pill tone="blue">{T(hi, 'By Vaidya', 'वैद्य द्वारा')}</Pill>}
  </li>)}</ol>
}

function ToolCard({ kind, hi, latest, count, onStart, onHistory, open, schedule }) {
  const m = TOOL_META[kind]
  return <article className={`as-tool ${kind}`}>
    <div className="as-tool-top"><span className="as-icon"><Icon name={m.icon} /></span><div><h3>{pick(m, hi)}</h3><p>{pick(m.what, hi)}</p></div></div>
    {latest ? <div className="as-tool-last">
      {kind === 'prakriti' ? <><b className="as-tool-band">{prakritiLabel(latest.result, hi)}</b><DoshaBars counts={latest.result?.counts} hi={hi} /></>
        : <><div className="as-tool-score"><b>{latest.score}</b><span>/ {latest.max_score}</span><em className={`tone-${bandOf(kind, latest.band)?.tone}`}>{bandName(kind, latest, hi)}</em></div><Change result={latest.result} hi={hi} worseUp={kind === 'phq9'} />
          {kind === 'phq9' && latest.result?.self_harm && <p className="as-tool-urgent"><Icon name="alert" size={15} />{T(hi, 'Question 9 was marked. Keep them safe and talk to a doctor today.', 'सवाल 9 चिह्नित था। उन्हें सुरक्षित रखें और आज ही डॉक्टर से बात करें।')}</p>}</>}
      <small>{T(hi, 'Last done', 'पिछली बार')} {friendlyDate(latest.taken_on, hi)}</small>
    </div> : <p className="as-tool-empty">{T(hi, 'Not done yet.', 'अभी नहीं हुआ।')}</p>}
    <small className="as-tool-who">{pick(m.who, hi)}</small>
    {schedule}
    <div className="live-actions">
      {onStart && <button className="primary-btn" onClick={onStart}>{latest ? T(hi, 'Do it again', 'फिर से करें') : T(hi, 'Start', 'शुरू करें')}</button>}
      {count > 1 && <button className="secondary-btn" aria-expanded={open} onClick={onHistory}>{open ? T(hi, 'Hide history', 'इतिहास छिपाएँ') : T(hi, `History (${count})`, `इतिहास (${count})`)}</button>}
    </div>
  </article>
}

/* ------------------------------------------------------------------ caregiver page */
export function AssessmentsPage({ hi, list, selected, selectedPatientId, setSelectedPatientId, header }) {
  const [running, setRunning] = useState(null)
  const [open, setOpen] = useState(null)
  const all = useLoad(() => api.assessments(selectedPatientId), selectedPatientId)
  const mine = useLoad(() => api.myCaregiverChecks(), 'me')
  const due = useLoad(() => api.assessmentSchedule(selectedPatientId).catch(() => []), `due:${selectedPatientId}`)
  const dueFor = (k) => due.data?.find((d) => d.kind === k)
  const changeSchedule = async (kind, days) => { await api.setAssessmentSchedule(selectedPatientId, kind, days); due.reload() }
  const canWrite = selected.my_access.access_scope !== 'view'
  const byKind = (k) => (k === 'caregiver_strain' ? mine.data : all.data?.filter((a) => a.kind === k)) || []
  const name = selected.full_name

  if (running) return <>
    <WorkspaceHeader title={pick(TOOL_META[running], hi)} subtitle={running === 'caregiver_strain' ? T(hi, 'Private to you', 'सिर्फ़ आपके लिए') : T(hi, `For ${name}`, `${name} के लिए`)} {...header} />
    <Runner kind={running} hi={hi} patientId={selectedPatientId} onDone={() => (running === 'caregiver_strain' ? mine.reload() : (all.reload(), due.reload()))} onCancel={() => setRunning(null)} />
  </>

  const card = (k) => <div key={k} className="as-tool-wrap">
    <ToolCard kind={k} hi={hi} latest={byKind(k)[0]} count={byKind(k).length} open={open === k}
      onStart={canWrite || k === 'caregiver_strain' ? () => setRunning(k) : null} onHistory={() => setOpen(open === k ? null : k)}
      schedule={['adl', 'cognitive', 'phq9'].includes(k) ? <ScheduleControl kind={k} due={dueFor(k)} hi={hi} name={name.split(' ')[0]} canEdit={canWrite} onChange={changeSchedule} /> : null} />
    {open === k && <History kind={k} items={byKind(k)} hi={hi} />}
  </div>
  return <>
    <WorkspaceHeader title={T(hi, 'Assessments', 'आकलन')} subtitle={T(hi, `Track ${name} over time and keep an eye on yourself`, `${name} की स्थिति समय के साथ देखें, और अपना भी ध्यान रखें`)} {...header} />
    <PatientSelector patients={list} selectedPatientId={selectedPatientId} setSelectedPatientId={setSelectedPatientId} hi={hi} label={T(hi, 'Assessments for', 'इस मरीज़ के लिए')} />
    <ErrorNote error={all.error} onRetry={all.reload} />
    {!canWrite && <div className="live-note">{T(hi, 'You have view-only access, so you can see results but not record new ones.', 'आपके पास केवल देखने की अनुमति है, इसलिए नया आकलन दर्ज नहीं कर सकते।')}</div>}
    <h2 className="as-group">{T(hi, `About ${name}`, `${name} के बारे में`)}</h2>
    {!all.data ? <Skeleton variant="panel" /> : <div className="as-tools" data-tour="assessment-tools">{['adl', 'cognitive', 'phq9', 'prakriti'].map(card)}</div>}
    {all.data && ['adl', 'cognitive', 'phq9'].some((k) => byKind(k).length > 0) && <section className="panel pc-panel" data-tour="progress">
      <div className="panel-head"><div><span className="eyebrow">{T(hi, 'Progress over time', 'समय के साथ बदलाव')}</span>
        <h2>{T(hi, `How ${name.split(' ')[0]} is doing, check by check`, `हर जाँच के साथ ${name.split(' ')[0]} की स्थिति`)}</h2></div></div>
      <div className="pc-grid">{['adl', 'cognitive', 'phq9'].filter((k) => k !== 'phq9' || byKind(k).length > 0).map((k) => <ProgressChart key={k} kind={k} items={byKind(k)} due={dueFor(k)} hi={hi} />)}</div>
    </section>}
    <p className="as-fine as-repeat">{T(hi, 'Do ADL and the memory screen on the same schedule and at the same time of day, so the graph compares like with like. A big drop is sent to the Vaidya automatically.', 'ADL और याददाश्त जाँच एक ही अंतराल पर और दिन के एक ही समय करें, ताकि ग्राफ़ सही तुलना दिखाए। बड़ी गिरावट अपने-आप वैद्य को भेजी जाती है।')}</p>
    <h2 className="as-group">{T(hi, 'About you', 'आपके बारे में')}</h2>
    <div className="as-tools single">{card('caregiver_strain')}</div>
    <CounsellingCard hi={hi} />
  </>
}

/* ------------------------------------------------------------------ Vaidya: patient record panel (English) */
export function PatientAssessments({ patientId }) {
  const all = useLoad(() => api.assessments(patientId), patientId)
  const due = useLoad(() => api.assessmentSchedule(patientId).catch(() => []), `due:${patientId}`)
  const dueFor = (k) => due.data?.find((d) => d.kind === k)
  const [running, setRunning] = useState(null)
  const byKind = (k) => all.data?.filter((a) => a.kind === k) || []
  if (running) return <Runner kind={running} hi={false} patientId={patientId} audience="vaidya" onDone={all.reload} onCancel={() => setRunning(null)} />
  return <section className="panel live-section as-vaidya">
    <div className="panel-head"><span className="eyebrow">Assessments</span>
      <div className="live-actions">{['cognitive', 'prakriti', 'adl', 'phq9'].map((k) => <button key={k} className="secondary-btn" onClick={() => setRunning(k)}>Record {({ adl: 'ADL', cognitive: 'cognitive screen', prakriti: 'Prakriti', phq9: 'PHQ-9' })[k]}</button>)}</div>
    </div>
    <ErrorNote error={all.error} onRetry={all.reload} />
    {all.data && all.data.some((a) => ['adl', 'cognitive', 'phq9'].includes(a.kind)) && <div className="pc-grid pc-vaidya">
      {['adl', 'cognitive', 'phq9'].map((k) => <div key={k}><ProgressChart kind={k} items={byKind(k)} due={dueFor(k)} hi={false} />
        <ScheduleControl kind={k} due={dueFor(k)} hi={false} name="the patient" canEdit onChange={async (kind, days) => { await api.setAssessmentSchedule(patientId, kind, days); due.reload() }} /></div>)}
    </div>}
    {!all.data ? <Skeleton variant="panel" /> : !all.data.length ? <Empty>No assessments yet. The family can record ADL and Prakriti from their app, or you can record them here.</Empty>
      : <div className="as-vaidya-grid">{['prakriti', 'adl', 'cognitive', 'phq9'].map((k) => {
        const items = byKind(k)
        return <div key={k} className="as-vaidya-col">
          <h4>{TOOL_META[k].en}</h4>
          {items[0] ? <AssessmentResult a={items[0]} hi={false} audience="vaidya" /> : <p className="as-tool-empty">Not recorded.</p>}
          {items.length > 1 && <><h5>Earlier</h5><History kind={k} items={items.slice(1)} hi={false} /></>}
        </div>
      })}</div>}
  </section>
}

/* Compact view used in the Vaidya's review detail. */
export function AssessmentSummary({ a }) {
  return <div className="as-summary">
    <p className="live-meta">{TOOL_META[a.kind]?.en} · {a.taken_on} · answered by {a.respondent}</p>
    <AssessmentResult a={a} hi={false} audience="vaidya" />
  </div>
}
