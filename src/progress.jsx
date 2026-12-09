// Longitudinal view of ADL (0-14) and the memory screen (0-30), plus the repeat schedule and reminders.
// Two small charts, never one chart with two y-axes: the scores have different scales. Band zones sit
// behind the line so every point reads against its thresholds. Hover or focus a point for details;
// "Show as a table" gives the same data without the chart.
import { useMemo, useState } from 'react'
import { friendlyDate } from './labels'
import { ADL_BANDS, COG_BANDS, PHQ9_BANDS } from './assessmentData'
import { downloadReminder, dueText } from './progressUtil'

const T = (hi, en, hindi) => (hi ? hindi : en)
const DAY = 86400000

const SCALES = {
  adl: { max: 14, bands: ADL_BANDS, zones: [[0, 4, 'heavy_help'], [5, 8, 'moderate_help'], [9, 12, 'mild_help'], [13, 14, 'independent']],
    title: ['Daily living (ADL)', 'रोज़मर्रा के काम (ADL)'], better: ['Higher is more independent', 'ज़्यादा = ज़्यादा आत्मनिर्भर'] },
  cognitive: { max: 30, bands: COG_BANDS, zones: [[0, 9, 'possible_severe'], [10, 17, 'possible_moderate'], [18, 25, 'possible_mild'], [26, 30, 'expected_range']],
    title: ['Memory and thinking screen', 'याददाश्त और सोच की जाँच'], better: ['Higher is better', 'ज़्यादा = बेहतर'] },
  phq9: { max: 27, bands: PHQ9_BANDS, worseUp: true, zones: [[0, 4, 'minimal'], [5, 9, 'mild'], [10, 14, 'moderate'], [15, 19, 'moderately_severe'], [20, 27, 'severe']],
    title: ['Mood (PHQ-9)', 'मन (PHQ-9)'], better: ['Lower is better', 'कम = बेहतर'] },
}
const pick = (o, hi) => (Array.isArray(o) ? o[hi ? 1 : 0] : hi ? o.hi : o.en)
const toTime = (d) => new Date(`${d}T00:00:00`).getTime()

export function ProgressChart({ kind, items, due, hi }) {
  const s = SCALES[kind]
  const [hover, setHover] = useState(null)
  const pts = useMemo(() => [...items].filter((a) => a.score != null)
    .sort((a, b) => toTime(a.taken_on) - toTime(b.taken_on) || a.created_at.localeCompare(b.created_at)), [items])
  const W = 560, H = 210, L = 30, R = 112, TOP = 12, B = 28
  const pw = W - L - R, ph = H - TOP - B
  const dueT = due?.next_due && due.status !== 'off' ? toTime(due.next_due) : null
  const times = pts.map((p) => toTime(p.taken_on)).concat(dueT ? [dueT] : [])
  let t0 = Math.min(...times), t1 = Math.max(...times)
  if (!times.length) { t0 = 0; t1 = 30 * DAY }
  if (t1 - t0 < 20 * DAY) { const mid = (t0 + t1) / 2; t0 = mid - 15 * DAY; t1 = mid + 15 * DAY }
  const pad = (t1 - t0) * 0.06
  const x = (t) => L + ((t - (t0 - pad)) / (t1 + pad - (t0 - pad))) * pw
  const y = (v) => TOP + ph - (v / s.max) * ph
  const yBand = (from, to) => [y(to + 0.5 > s.max ? s.max : to + 0.5), y(from - 0.5 < 0 ? 0 : from - 0.5)]
  const first = pts[0], last = pts[pts.length - 1]
  const summary = !pts.length ? T(hi, 'No results yet.', 'अभी कोई नतीजा नहीं।')
    : pts.length === 1 ? T(hi, `One result: ${last.score} of ${s.max} on ${friendlyDate(last.taken_on, hi)}.`, `एक नतीजा: ${friendlyDate(last.taken_on, hi)} को ${s.max} में से ${last.score}।`)
      : T(hi, `From ${first.score} on ${friendlyDate(first.taken_on, hi)} to ${last.score} on ${friendlyDate(last.taken_on, hi)}, out of ${s.max}.`, `${friendlyDate(first.taken_on, hi)} को ${first.score} से ${friendlyDate(last.taken_on, hi)} को ${last.score} (कुल ${s.max})।`)
  const change = pts.length > 1 ? last.score - first.score : null
  const id = `pc-${kind}`
  const h = hover != null ? pts[hover] : null

  return <figure className="pc">
    <figcaption className="pc-head">
      <div><h3 id={`${id}-t`}>{pick(s.title, hi)}</h3><small>{pick(s.better, hi)}</small></div>
      {change != null && <span className={`pc-change ${change === 0 ? '' : (s.worseUp ? change > 0 : change < 0) ? 'down' : 'up'}`}>
        {change === 0 ? T(hi, 'No change overall', 'कुल मिलाकर कोई बदलाव नहीं') : T(hi, `${change > 0 ? '+' : '−'}${Math.abs(change)} since first check`, `पहली जाँच से ${change > 0 ? '+' : '−'}${Math.abs(change)}`)}</span>}
    </figcaption>
    <div className="pc-plot">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${id}-t ${id}-d`} preserveAspectRatio="xMidYMid meet">
        <desc id={`${id}-d`}>{summary}</desc>
        {s.zones.map(([from, to, band]) => { const [y1, y2] = yBand(from, to); return <g key={band}>
          <rect className={`pc-zone tone-${s.bands[band].tone}`} x={L} y={y1} width={pw} height={Math.max(0, y2 - y1)} />
          <text className="pc-zone-label" x={L + pw + 8} y={(y1 + y2) / 2 + 4}>{pick(s.bands[band], hi).replace(/^Possible (\w)/, (_, c) => c.toUpperCase()).replace(/^संभावित /, '')}</text>
        </g> })}
        {[0, s.max].map((v) => <text key={v} className="pc-axis" x={L - 6} y={y(v) + 4} textAnchor="end">{v}</text>)}
        <line className="pc-base" x1={L} x2={L + pw} y1={y(0)} y2={y(0)} />
        {dueT && <g className="pc-due">
          <line x1={x(dueT)} x2={x(dueT)} y1={TOP} y2={TOP + ph} />
          <text x={x(dueT)} y={H - 8} textAnchor={x(dueT) > L + pw - 30 ? 'end' : 'middle'}>{due.status === 'upcoming' ? T(hi, `Next ${friendlyDate(due.next_due, hi)}`, `अगली ${friendlyDate(due.next_due, hi)}`) : T(hi, 'Due now', 'अभी करनी है')}</text>
        </g>}
        {pts.length > 1 && <polyline className="pc-line" points={pts.map((p) => `${x(toTime(p.taken_on))},${y(p.score)}`).join(' ')} />}
        {pts.map((p, i) => <g key={p.assessment_id}>
          <circle className="pc-dot" cx={x(toTime(p.taken_on))} cy={y(p.score)} r={hover === i ? 6.5 : 5} />
          <circle className="pc-hit" cx={x(toTime(p.taken_on))} cy={y(p.score)} r={14} tabIndex={0}
            aria-label={`${friendlyDate(p.taken_on, hi)}: ${p.score} / ${s.max}, ${pick(s.bands[p.band] || { en: p.band, hi: p.band }, hi)}`}
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} />
        </g>)}
        {last && <text className="pc-last" x={x(toTime(last.taken_on))} y={y(last.score) - 11} textAnchor="middle">{last.score}</text>}
        {pts.length > 0 && [first, last].filter((p, i, a) => i === 0 || p !== a[0]).map((p) => <text key={`d-${p.assessment_id}`} className="pc-axis" x={x(toTime(p.taken_on))} y={H - 8}
          textAnchor="middle" opacity={dueT && Math.abs(x(toTime(p.taken_on)) - x(dueT)) < 110 ? 0 : 1}>{friendlyDate(p.taken_on, hi)}</text>)}
      </svg>
      {h && <div className="pc-tip" role="status" style={{ left: `${(x(toTime(h.taken_on)) / W) * 100}%`, top: `${(y(h.score) / H) * 100}%` }}>
        <b>{h.score} / {s.max}</b> {pick(s.bands[h.band] || { en: h.band, hi: h.band }, hi)}
        <span>{friendlyDate(h.taken_on, hi)}{h.respondent === 'vaidya' ? T(hi, ' · by Vaidya', ' · वैद्य द्वारा') : ''}</span>
        {h.result?.change != null && <span>{h.result.change > 0 ? '+' : ''}{h.result.change} {T(hi, 'vs previous', 'पिछली बार से')}</span>}
      </div>}
    </div>
    <p className="pc-summary">{summary}{pts.length === 1 ? T(hi, ' Do it again to start seeing the trend.', ' रुझान देखने के लिए फिर से करें।') : ''}</p>
    {pts.length > 0 && <details className="pc-table"><summary>{T(hi, 'Show as a table', 'तालिका में देखें')}</summary>
      <table><thead><tr><th>{T(hi, 'Date', 'तारीख')}</th><th>{T(hi, 'Score', 'स्कोर')}</th><th>{T(hi, 'Result', 'नतीजा')}</th><th>{T(hi, 'Change', 'बदलाव')}</th></tr></thead>
        <tbody>{[...pts].reverse().map((p) => <tr key={p.assessment_id}><td>{friendlyDate(p.taken_on, hi)}</td><td>{p.score} / {s.max}</td>
          <td>{pick(s.bands[p.band] || { en: p.band, hi: p.band }, hi)}</td><td>{p.result?.change != null ? `${p.result.change > 0 ? '+' : ''}${p.result.change}` : '–'}</td></tr>)}</tbody></table>
    </details>}
  </figure>
}

/* ------------------------------------------------------------------ schedule + reminders */
const OPTIONS = [[15, 'Every 15 days', 'हर 15 दिन'], [30, 'Every month', 'हर महीने'], [0, 'Off', 'बंद']]

export function ScheduleControl({ kind, due, hi, name, canEdit, onChange }) {
  const [busy, setBusy] = useState(false)
  if (!due) return null
  const set = async (v) => { if (v === due.interval_days || busy) return; setBusy(true); try { await onChange(kind, v) } finally { setBusy(false) } }
  return <div className={`as-schedule ${due.status}`}>
    <p className="as-due">{dueText(due, hi)}</p>
    <div className="as-repeat" role="group" aria-label={T(hi, 'Repeat', 'दोहराएँ')}>
      <span>{T(hi, 'Repeat', 'दोहराएँ')}</span>
      {OPTIONS.map(([v, en, h]) => <button type="button" key={v} className={due.interval_days === v ? 'active' : ''} aria-pressed={due.interval_days === v}
        disabled={!canEdit || busy} onClick={() => set(v)}>{T(hi, en, h)}</button>)}
    </div>
    {due.status !== 'off' && <button type="button" className="text-btn as-cal" onClick={() => downloadReminder(kind, due, name, hi)}>
      {T(hi, 'Add a repeating reminder to my phone calendar', 'फ़ोन के कैलेंडर में दोहराने वाला रिमाइंडर जोड़ें')}</button>}
  </div>
}
