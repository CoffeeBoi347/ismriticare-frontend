// Helpers for the assessment schedule: due-date wording and the repeating calendar reminder (.ics).
import { friendlyDate } from './labels'

const T = (hi, en, hindi) => (hi ? hindi : en)
const TITLES = { adl: ['Daily living (ADL) check', 'रोज़मर्रा के काम (ADL) की जाँच'], cognitive: ['Memory and thinking screen', 'याददाश्त और सोच की जाँच'], phq9: ['Mood check (PHQ-9)', 'मन की जाँच (PHQ-9)'] }

export function dueText(d, hi) {
  if (!d) return ''
  if (d.status === 'off') return T(hi, 'Reminders off', 'रिमाइंडर बंद')
  if (d.status === 'never') return T(hi, 'Not done yet: do the first one to start the graph', 'अभी नहीं हुआ: ग्राफ़ शुरू करने के लिए पहली बार करें')
  if (d.status === 'upcoming') return T(hi, `Next due in ${d.days} day${d.days === 1 ? '' : 's'} (${friendlyDate(d.next_due, hi)})`, `अगली बार ${d.days} दिन में (${friendlyDate(d.next_due, hi)})`)
  if (d.days === 0) return T(hi, 'Due today', 'आज करनी है')
  if (d.status === 'due') return T(hi, `Due now (since ${friendlyDate(d.next_due, hi)})`, `अभी करनी है (${friendlyDate(d.next_due, hi)} से)`)
  return T(hi, `Overdue by ${-d.days} days`, `${-d.days} दिन से बाकी`)
}

function icsDate(iso) { return iso.replaceAll('-', '') }

export function downloadReminder(kind, d, name, hi) {
  const start = d.status === 'upcoming' ? d.next_due : new Date().toISOString().slice(0, 10)
  const rule = d.interval_days === 15 ? 'FREQ=DAILY;INTERVAL=15' : 'FREQ=MONTHLY'
  const title = T(hi, `${TITLES[kind][0]} for ${name} (iSmritiCare)`, `${name}: ${TITLES[kind][1]} (iSmritiCare)`)
  const desc = T(hi, 'Open iSmritiCare → Assessments and do the check. Doing it on a regular schedule shows the Vaidya how things change.', 'iSmritiCare खोलें → आकलन, और जाँच करें। नियमित जाँच से वैद्य को बदलाव दिखता है।')
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//iSmritiCare//Assessments//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:ismriticare-${kind}-${Date.now()}@ismriticare`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${icsDate(start)}`, `RRULE:${rule}`,
    `SUMMARY:${title}`, `DESCRIPTION:${desc}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT10H', `DESCRIPTION:${title}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR']
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `ismriticare-${kind}-reminder.ics`
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

