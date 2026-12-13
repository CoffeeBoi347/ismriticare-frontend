import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actionText, caseloadRows } from '../src/caseload.js'

const p = (id, extra) => ({ patient_id: id, full_name: id, open_escalations: 0, unreviewed_reports: 0, pending_plans: 0, last_log_on: '2026-12-13', ...extra })

test('alerts first, then families gone quiet, then other work, then routine', () => {
  const rows = caseloadRows([
    p('routine'), p('reports', { unreviewed_reports: 2 }), p('quiet', { last_log_on: '2026-12-05' }),
    p('never', { last_log_on: null }), p('alert', { open_escalations: 1 }),
  ], '2026-12-13')
  assert.deepEqual(rows.map((r) => r.patient_id), ['alert', 'never', 'quiet', 'reports', 'routine'])
  assert.equal(rows.find((r) => r.patient_id === 'quiet').quiet, 8)
  assert.deepEqual(rows.find((r) => r.patient_id === 'routine').actions, [])
})

test('next-step text in English and Hindi', () => {
  assert.equal(actionText(['reports', 1], 'en'), 'Review 1 new report')
  assert.equal(actionText(['quiet', 5], 'en'), 'No check-in for 5 days: call the family')
  assert.match(actionText(['alert', 2], 'hi'), /अलर्ट/)
})
