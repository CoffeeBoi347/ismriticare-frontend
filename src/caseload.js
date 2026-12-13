import { localDay } from './labels.js'

const T = (language, en, hi) => language === 'hi' ? hi : en
const DAY_MS = 86400000
export function caseloadRows(list, today = localDay(new Date().toISOString())) {
  const since = (day) => day ? Math.round((new Date(`${today}T00:00:00`) - new Date(`${day}T00:00:00`)) / DAY_MS) : null
  return list.map((p) => {
    const quiet = since(p.last_log_on)
    const actions = []
    if (p.open_escalations) actions.push(['alert', p.open_escalations])
    if (p.unreviewed_reports) actions.push(['reports', p.unreviewed_reports])
    if (p.pending_plans) actions.push(['plan', p.pending_plans])
    if (quiet == null || quiet > 3) actions.push(['quiet', quiet])
    const rank = p.open_escalations ? 0 : quiet == null || quiet > 3 ? 1 : actions.length ? 2 : 3
    return { ...p, quiet, actions, rank }
  }).sort((a, b) => a.rank - b.rank || (b.quiet ?? 999) - (a.quiet ?? 999) || a.full_name.localeCompare(b.full_name))
}

export function actionText(action, language) {
  const [kind, n] = action
  if (kind === 'alert') return T(language, `Respond to ${n} open alert${n === 1 ? '' : 's'}`, `${n} खुले अलर्ट देखें`)
  if (kind === 'reports') return T(language, `Review ${n} new report${n === 1 ? '' : 's'}`, `${n} नई रिपोर्ट देखें`)
  if (kind === 'plan') return T(language, 'Approve or return the proposed plan', 'प्रस्तावित योजना स्वीकृत करें या लौटाएँ')
  return n == null ? T(language, 'No check-ins yet: call the family', 'अभी तक कोई चेक-इन नहीं: परिवार को फ़ोन करें')
    : T(language, `No check-in for ${n} days: call the family`, `${n} दिन से चेक-इन नहीं: परिवार को फ़ोन करें`)
}

