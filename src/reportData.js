import { localDay, lastDays } from './labels.js'

function shiftDay(day, amount) {
  const date = new Date(`${day}T12:00:00`)
  date.setDate(date.getDate() + amount)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function daysForWeek(offset = 0, today = lastDays(1)[0]) {
  return Array.from({ length: 7 }, (_, index) => shiftDay(today, offset * 7 - 6 + index))
}

export function averageSleep(logs = []) {
  const recorded = logs.map((log) => log.sleep?.duration_minutes).filter((minutes) => Number.isFinite(minutes))
  return recorded.length ? recorded.reduce((total, minutes) => total + minutes, 0) / recorded.length / 60 : null
}

export function weekStats(logs = [], days, escalations = []) {
  const inRange = new Set(days)
  const weekLogs = logs.filter((log) => inRange.has(log.observed_on))
  const logDays = new Map(weekLogs.map((log) => [log.log_id, log.observed_on]))
  const alertCount = escalations.filter((event) => {
    const day = event.source === 'daily_log' && logDays.get(event.source_id)
      ? logDays.get(event.source_id)
      : event.created_at ? localDay(event.created_at) : null
    return inRange.has(day)
  }).length
  const countBy = (field) => weekLogs.reduce((counts, log) => {
    const value = field(log)
    if (value) counts[value] = (counts[value] || 0) + 1
    return counts
  }, {})

  return {
    logs: weekLogs,
    checkIns: new Set(weekLogs.map((log) => log.observed_on)).size,
    averageSleep: averageSleep(weekLogs),
    poorSleep: weekLogs.filter((log) => log.sleep?.quality === 'poor').length,
    falls: weekLogs.filter((log) => log.falls?.occurred).map((log) => log.observed_on),
    alerts: alertCount,
    moods: countBy((log) => log.mood),
    appetite: countBy((log) => log.appetite),
    agitation: countBy((log) => log.agitation),
  }
}

export function latestAssessments(assessments = []) {
  return ['adl', 'cognitive', 'prakriti'].map((kind) =>
    assessments
      .filter((assessment) => assessment.kind === kind)
      .sort((a, b) => String(b.taken_on || '').localeCompare(String(a.taken_on || '')))[0],
  ).filter(Boolean)
}

export function assessmentHistory(assessments = []) {
  return ['adl', 'cognitive', 'prakriti'].flatMap((kind) =>
    assessments
      .filter((assessment) => assessment.kind === kind)
      .sort((a, b) => String(b.taken_on || '').localeCompare(String(a.taken_on || '')))
      .slice(0, 2),
  )
}

export function sortedByObservedOn(logs = []) {
  return [...logs].sort((a, b) => String(a.observed_on || '').localeCompare(String(b.observed_on || '')))
}

export function compactSleepChange(current, previous) {
  if (current == null || previous == null) return null
  const change = current - previous
  return Math.abs(change) < 0.05 ? 0 : change
}

export function dayForEvent(event) {
  if (!event?.created_at) return null
  return localDay(event.created_at)
}

export { shiftDay }
