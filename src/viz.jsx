import { useEffect, useState } from 'react'
import { AGITATION, MOOD, SLEEP_QUALITY, TRIGGERS, agitationTone, label, localDay, moodTone } from './labels'
import { Icon } from './ui'

const T = (hi, en, hindi) => (hi ? hindi : en)

/* ====================================================================
   14-day trend: sleep bars (coloured by quality), mood + agitation dots,
   escalation flags and the day a care plan was approved.
   Missing data is shown as missing — never as zero.
   ==================================================================== */
export function TrendChart({ days, logs = [], escalations = [], planApprovedAt, hi }) {
  const byDay = Object.fromEntries(logs.map((l) => [l.observed_on, l]))
  const logDay = Object.fromEntries(logs.map((l) => [l.log_id, l.observed_on]))
  const flags = {}
  escalations.forEach((e) => {
    const day = (e.source === 'daily_log' && logDay[e.source_id]) || localDay(e.created_at)
    ;(flags[day] ||= []).push(e)
  })
  const planDay = planApprovedAt ? localDay(planApprovedAt) : null
  const recorded = logs.filter((l) => l.sleep?.duration_minutes != null)
  const avg = recorded.length ? recorded.reduce((s, l) => s + l.sleep.duration_minutes, 0) / recorded.length / 60 : null

  return <div className="trend" role="img" aria-label={T(hi, `Sleep, mood and agitation over ${days.length} days`, `${days.length} दिनों की नींद, मनोदशा और बेचैनी`)}>
    <div className="trend-summary">
      <span><b>{logs.length}</b>/{days.length} {T(hi, 'days logged', 'दिन दर्ज')}</span>
      <span><b>{avg == null ? '—' : `${avg.toFixed(1)} h`}</b> {T(hi, 'avg sleep', 'औसत नींद')}</span>
      <span><b className={Object.keys(flags).length ? 'red' : ''}>{Object.values(flags).flat().length}</b> {T(hi, 'alerts', 'अलर्ट')}</span>
    </div>
    <div className="trend-body">
      <div className="trend-labels" aria-hidden="true">
        <span className="r-flag" /><span className="r-bar">{T(hi, 'Sleep', 'नींद')}</span><span className="r-val" />
        <span className="r-dot">{T(hi, 'Mood', 'मनोदशा')}</span><span className="r-dot">{T(hi, 'Agitation', 'बेचैनी')}</span><span className="r-day" />
      </div>
      <div className="trend-cols" style={{ '--n': days.length }}>
        {days.map((d, i) => {
          const l = byDay[d]
          const mins = l?.sleep?.duration_minutes
          const hrs = mins != null ? mins / 60 : null
          const dayFlags = flags[d] || []
          const worst = dayFlags.some((e) => e.severity === 'emergency') ? 'emergency' : dayFlags.length ? 'urgent' : null
          const date = new Date(`${d}T00:00:00`)
          const tip = l
            ? `${d} — ${T(hi, 'sleep', 'नींद')} ${hrs != null ? `${hrs.toFixed(1)}h ` : ''}(${label(SLEEP_QUALITY, l.sleep?.quality, hi)}), ${T(hi, 'mood', 'मनोदशा')} ${label(MOOD, l.mood, hi)}, ${T(hi, 'agitation', 'बेचैनी')} ${label(AGITATION, l.agitation, hi)}${l.falls?.occurred ? `, ${T(hi, 'fall', 'गिरे')}` : ''}`
            : `${d} — ${T(hi, 'no check-in', 'चेक-इन नहीं')}`
          return <div key={d} className={`trend-col${planDay === d ? ' plan-day' : ''}${l ? '' : ' empty'}`} title={tip} style={{ '--i': i }}>
            <span className="r-flag">{worst && <i className={`trend-flag ${worst}`} title={dayFlags.map((e) => label(TRIGGERS, e.trigger_type, hi)).join(', ')}>!</i>}{planDay === d && <em className="trend-plan">{T(hi, 'Plan', 'योजना')}</em>}</span>
            <span className="r-bar"><i className={`trend-bar q-${l ? (hrs == null ? 'unknown' : l.sleep?.quality) : 'none'}`} style={{ '--h': hrs == null ? (l ? 0.08 : 0) : Math.min(1, hrs / 10) }} /></span>
            <small className="r-val">{hrs != null ? hrs.toFixed(1) : l ? '?' : ''}</small>
            <span className="r-dot"><i className={`trend-dot tone-${l ? moodTone(l.mood) : 'none'}`} /></span>
            <span className="r-dot"><i className={`trend-dot agit tone-${l ? agitationTone(l.agitation) : 'none'}`} /></span>
            <span className="r-day"><small>{date.toLocaleDateString(hi ? 'hi-IN' : 'en-IN', { weekday: 'narrow' })}</small><b>{date.getDate()}</b></span>
          </div>
        })}
      </div>
    </div>
    <div className="trend-legend">
      <span><i className="trend-bar q-good" />{T(hi, 'Good sleep', 'अच्छी नींद')}</span>
      <span><i className="trend-bar q-poor" />{T(hi, 'Poor sleep', 'कमज़ोर नींद')}</span>
      <span><i className="trend-dot tone-good" />{T(hi, 'Calm', 'शांत')}</span>
      <span><i className="trend-dot tone-mid" />{T(hi, 'Unsettled', 'अशांत')}</span>
      <span><i className="trend-dot tone-bad" />{T(hi, 'Confused / severe', 'उलझन / गंभीर')}</span>
      <span><i className="trend-flag urgent">!</i>{T(hi, 'Alert', 'अलर्ट')}</span>
      {planDay && <span><i className="trend-plan-key" />{T(hi, 'Care plan approved', 'योजना स्वीकृत')}</span>}
    </div>
  </div>
}

/* ====================================================================
   Safety pipeline: what happened to a question, step by step.
   While waiting it animates as a progress indicator; once the result
   arrives it shows the backend's real pipeline record.
   ==================================================================== */
const STEPS = [
  ['gate', 'Red-flag check', 'रेड-फ्लैग जाँच'],
  ['retrieve', 'Search sources', 'स्रोत खोज'],
  ['verify', 'Verify claims', 'दावों की जाँच'],
  ['answer', 'Answer', 'उत्तर'],
]

function derivePipeline(r) {
  if (r.pipeline) return r.pipeline
  // results saved before the backend recorded a pipeline
  if (r.status === 'escalated') return { gate: 'escalate', ai_called: false, reason: 'red_flag' }
  if (r.status === 'blocked') return { gate: 'block', ai_called: false, reason: 'policy_block' }
  if (r.status === 'failed') return { gate: 'pass', ai_called: true, reason: 'ai_unavailable' }
  return { gate: 'pass', ai_called: true, reason: r.status === 'verified' ? null : 'verification_failed' }
}

function traceStates(r, hi) {
  const p = derivePipeline(r)
  const sources = new Set((r.claims || []).flatMap((c) => c.citations.map((x) => x.source_id))).size
  const skip = (note) => ({ state: 'skip', note })
  if (p.gate === 'escalate') {
    return [
      { state: r.escalation?.severity === 'emergency' ? 'stop' : 'warn', note: label(TRIGGERS, r.escalation?.trigger_type, hi) },
      skip(T(hi, 'AI not called', 'AI को नहीं भेजा')), skip(''), skip(T(hi, 'Sent to Vaidya', 'वैद्य को भेजा')),
    ]
  }
  if (p.gate === 'block') return [{ state: 'warn', note: T(hi, 'Unsafe request', 'असुरक्षित अनुरोध') }, skip(T(hi, 'AI not called', 'AI को नहीं भेजा')), skip(''), skip('')]
  const gate = { state: 'done', note: T(hi, 'No red flags', 'कोई गंभीर संकेत नहीं') }
  if (p.reason === 'ai_unavailable') return [gate, { state: 'stop', note: T(hi, 'Service unavailable', 'सेवा उपलब्ध नहीं') }, skip(''), skip('')]
  if (p.reason === 'saved_answer') {
    return [gate, { state: 'warn', note: T(hi, 'Live AI offline', 'लाइव AI बंद') },
      { state: 'done', note: T(hi, 'Verified earlier', 'पहले जाँचा गया') },
      { state: 'done', note: T(hi, 'Saved answer', 'सहेजा उत्तर') }]
  }
  const retrieve = { state: 'done', note: T(hi, 'Approved texts', 'स्वीकृत ग्रंथ') }
  if (['low_retrieval_score', 'no_relevant_sources', 'no_index'].includes(p.reason)) {
    return [gate, { state: 'warn', note: T(hi, 'Nothing relevant found', 'कुछ प्रासंगिक नहीं मिला') }, skip(''),
      skip(r.review_created ? T(hi, 'Sent to Vaidya', 'वैद्य को भेजा') : T(hi, 'Withheld', 'रोका गया'))]
  }
  if (p.reason === 'ai_safety_block') return [gate, retrieve, { state: 'warn', note: T(hi, 'Safety filter', 'सुरक्षा फ़िल्टर') }, skip(T(hi, 'Withheld', 'रोका गया'))]
  if (p.reason) return [gate, retrieve, { state: 'warn', note: T(hi, 'Could not verify', 'सत्यापित नहीं') }, skip(r.review_created ? T(hi, 'Sent to Vaidya', 'वैद्य को भेजा') : T(hi, 'Withheld', 'रोका गया'))]
  return [gate, retrieve, { state: 'done', note: T(hi, `${r.claims.length} claim${r.claims.length === 1 ? '' : 's'} checked`, `${r.claims.length} दावे जाँचे`) },
    { state: 'done', note: T(hi, `${sources} source${sources === 1 ? '' : 's'}`, `${sources} स्रोत`) }]
}

const STEP_ICON = { done: 'check', stop: 'alert', warn: 'alert', skip: null }

export function SafetyTrace({ result, hi, live = false }) {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!live) return undefined
    const id = setInterval(() => setTick((t) => t + 1), 650)
    return () => clearInterval(id)
  }, [live])

  const states = live
    ? STEPS.map((_, i) => {
      const active = Math.min(tick, 2) // the server answers in one go; hold on "verify" until it does
      return { state: i < active ? 'done' : i === active ? 'active' : 'idle', note: '' }
    })
    : traceStates(result, hi)

  return <ol className={`trace${live ? ' live' : ''}`} aria-label={T(hi, 'Safety checks', 'सुरक्षा जाँच')}>
    {STEPS.map(([key, en, h], i) => {
      const s = states[i]
      return <li key={key} className={`trace-step ${s.state}`}>
        <span className="trace-dot">{s.state === 'active' ? <span className="live-spinner" /> : STEP_ICON[s.state] ? <Icon name={STEP_ICON[s.state]} size={12} /> : null}</span>
        <span className="trace-text"><strong>{hi ? h : en}</strong>{s.note && <small>{s.note}</small>}</span>
      </li>
    })}
  </ol>
}

/* Animated check mark for success states. */
export function SuccessMark() {
  return <svg className="success-mark" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" /><path d="M15 27l7 7 15-16" /></svg>
}
