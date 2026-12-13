// Thin client for the iSmritiCare FastAPI backend.
// Auth stays with Supabase (supabase-js keeps the session fresh); every request just
// forwards the current access token as a Bearer header. The backend verifies it.
import { supabase } from './supabase'

const API_BASE = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(status, code, message, details = [], requestId = null) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
    this.requestId = requestId
  }
}

export const newKey = () =>
  globalThis.crypto?.randomUUID?.() ||
  `k-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`

async function accessToken() {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token || null
}

export async function request(path, { method = 'GET', body, query, idempotencyKey } = {}) {
  const headers = { Accept: 'application/json' }
  const token = await accessToken()
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey

  let url = API_BASE + path
  if (query) {
    const params = new URLSearchParams()
    Object.entries(query).forEach(([k, v]) => {
      if (v === undefined || v === null || v === '') return
      if (Array.isArray(v)) v.forEach((item) => params.append(k, item))
      else params.append(k, String(v))
    })
    const qs = params.toString()
    if (qs) url += `?${qs}`
  }

  let res
  try {
    res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the iSmritiCare server. Is the backend running?')
  }
  if (res.status === 204) return null

  let json = null
  try { json = await res.json() } catch { /* non-JSON body */ }
  if (!res.ok) {
    const e = json?.error || {}
    // The patient list on screen is out of date (e.g. demo data re-seeded): ask the app to reload it.
    if (e.code === 'PATIENT_NOT_FOUND' && typeof window !== 'undefined') window.dispatchEvent(new Event('ismriti:patients-stale'))
    throw new ApiError(res.status, e.code || 'HTTP_ERROR', e.message || `Request failed (${res.status}).`, e.details || [], e.request_id)
  }
  return json?.data ?? json
}

/** Human-readable message including field-level validation details. */
export function errorText(error) {
  if (!error) return ''
  if (!(error instanceof ApiError)) return error.message || 'Something went wrong.'
  const fields = (error.details || []).filter((d) => d.field).map((d) => `${d.field}: ${d.issue}`)
  return fields.length ? `${error.message} (${fields.join('; ')})` : error.message
}

const enc = encodeURIComponent

export const api = {
  // account
  me: () => request('/auth/me'),
  updateMe: (body) => request('/auth/me', { method: 'PATCH', body }),
  consultants: () => request('/consultants'),

  // patients
  listPatients: (query) => request('/patients', { query: { limit: 100, ...query } }),
  getPatient: (id) => request(`/patients/${enc(id)}`),
  createPatient: (body) => request('/patients', { method: 'POST', body }),
  updatePatient: (id, body) => request(`/patients/${enc(id)}`, { method: 'PATCH', body }),
  team: (id) => request(`/patients/${enc(id)}/team`),
  updateMyRelationship: (id, relationship_label) =>
    request(`/patients/${enc(id)}/caregivers/me`, { method: 'PATCH', body: { relationship_label } }),
  assignConsultant: (id, consultant_user_id) =>
    request(`/patients/${enc(id)}/consultants`, { method: 'POST', body: { consultant_user_id } }),

  // consent
  consents: (patientId) => request(`/patients/${enc(patientId)}/consents`),
  recordConsent: (body) => request('/consents', { method: 'POST', body }),

  // daily monitoring
  listLogs: (patientId, query) => request(`/patients/${enc(patientId)}/daily-logs`, { query }),
  createLog: (patientId, body, idempotencyKey) =>
    request(`/patients/${enc(patientId)}/daily-logs`, { method: 'POST', body, idempotencyKey }),
  trends: (patientId, query) => request(`/patients/${enc(patientId)}/trends`, { query }),

  // escalations
  escalations: (patientId, query) => request(`/patients/${enc(patientId)}/escalations`, { query }),
  acknowledge: (id, note) => request(`/escalations/${enc(id)}/acknowledge`, { method: 'POST', body: { note } }),
  resolve: (id, outcome_code, note) =>
    request(`/escalations/${enc(id)}/resolve`, { method: 'POST', body: { outcome_code, note } }),

  // assistant
  conversations: (patientId) => request('/assistant/conversations', { query: { patient_id: patientId, limit: 20 } }),
  createConversation: (patient_id, language) =>
    request('/assistant/conversations', { method: 'POST', body: { patient_id, language } }),
  conversation: (id) => request(`/assistant/conversations/${enc(id)}`, { query: { limit: 100 } }),
  ask: (conversationId, message, language, idempotencyKey) =>
    request(`/assistant/conversations/${enc(conversationId)}/messages`, {
      method: 'POST', body: { message, language }, idempotencyKey,
    }),

  // consultant
  dashboard: () => request('/consultant/dashboard'),
  consultantPatients: (query) => request('/consultant/patients', { query: { limit: 100, ...query } }),
  timeline: (patientId) => request(`/consultant/patients/${enc(patientId)}/timeline`, { query: { limit: 30 } }),
  reviews: (query) => request('/consultant/reviews', { query: { limit: 50, ...query } }),
  review: (id) => request(`/consultant/reviews/${enc(id)}`),
  decide: (id, decision, note) =>
    request(`/consultant/reviews/${enc(id)}/decision`, { method: 'POST', body: { decision, note } }),

  // care plans
  carePlans: (patientId, status = 'current') => request(`/patients/${enc(patientId)}/care-plans`, { query: { status } }),
  createCarePlan: (patientId, body) => request(`/patients/${enc(patientId)}/care-plans`, { method: 'POST', body }),
  approvePlan: (id, expected_version, approval_note) =>
    request(`/care-plans/${enc(id)}/approve`, { method: 'POST', body: { expected_version, approval_note } }),
  rejectPlan: (id, expected_version, reason) =>
    request(`/care-plans/${enc(id)}/reject`, { method: 'POST', body: { expected_version, reason } }),

  // Vaidya verification (applicant side)
  myApplication: () => request('/vaidya-applications/me'),
  applyVaidya: (body) => request('/vaidya-applications', { method: 'POST', body }),

  // admin portal
  adminOverview: () => request('/admin/overview'),
  adminApplications: (status = 'pending') => request('/admin/vaidya-applications', { query: { status } }),
  approveApplication: (id, note) =>
    request(`/admin/vaidya-applications/${enc(id)}/approve`, { method: 'POST', body: { note: note || null } }),
  rejectApplication: (id, note) =>
    request(`/admin/vaidya-applications/${enc(id)}/reject`, { method: 'POST', body: { note } }),
  adminSafety: (query) => request('/admin/safety-events', { query }),
  adminUnassigned: () => request('/admin/patients/unassigned'),
  adminUsers: (query) => request('/admin/users', { query }),
  adminUpdateUser: (id, body) => request(`/admin/users/${enc(id)}`, { method: 'PATCH', body }),
  adminAudit: (query) => request('/admin/audit', { query }),

  // Assessments (scored on the server)
  assessments: (patientId, kind) => request(`/patients/${enc(patientId)}/assessments`, { query: { kind, limit: 50 } }),
  createAssessment: (patientId, body) => request(`/patients/${enc(patientId)}/assessments`, { method: 'POST', body }),
  myCaregiverChecks: () => request('/me/caregiver-checks'),

  // Silent decline, Suraksha herb-medicine check, AyurParam care-plan draft
  assessmentSchedule: (patientId) => request(`/patients/${enc(patientId)}/assessment-schedule`),
  setAssessmentSchedule: (patientId, kind, intervalDays) => request(`/patients/${enc(patientId)}/assessment-schedule`, { method: 'PUT', body: { kind, interval_days: intervalDays } }),
  decline: (patientId) => request(`/patients/${enc(patientId)}/decline`),
  suraksha: (patientId) => request(`/patients/${enc(patientId)}/suraksha`),
  surakshaCheck: (text, patientId) => request('/suraksha/check', { method: 'POST', body: { text, patient_id: patientId || null } }),
  surakshaRules: (status) => request('/suraksha/rules', { query: { status } }),
  editRule: (id, body) => request(`/suraksha/rules/${enc(id)}`, { method: 'PATCH', body }),
  explainRule: (id, version) => request(`/suraksha/rules/${enc(id)}/explain`, { method: 'POST', body: { expected_version: version } }),
  approveRule: (id, version, note) => request(`/suraksha/rules/${enc(id)}/approve`, { method: 'POST', body: { expected_version: version, note: note || null } }),
  retireRule: (id, version, note) => request(`/suraksha/rules/${enc(id)}/retire`, { method: 'POST', body: { expected_version: version, note: note || null } }),
  ruleToDraft: (id, version, note) => request(`/suraksha/rules/${enc(id)}/return-to-draft`, { method: 'POST', body: { expected_version: version, note: note || null } }),
  aiDraftCarePlan: (patientId) => request(`/patients/${enc(patientId)}/care-plans/ai-draft`, { method: 'POST' }),
  createCaregiverCheck: (answers) => request('/me/caregiver-checks', { method: 'POST', body: { answers } }),

  // Vitals
  vitals: (patientId, days = 60) => request(`/patients/${enc(patientId)}/vitals`, { query: { days } }),
  protocols: () => request('/protocols'),
  investigations: (patientId) => request(`/patients/${enc(patientId)}/investigations`),
  uploadInvestigation: (patientId, body, key) => request(`/patients/${enc(patientId)}/investigations`, { method: 'POST', body, idempotencyKey: key }),
  investigationFile: (patientId, id) => request(`/patients/${enc(patientId)}/investigations/${enc(id)}/file`),
  reviewInvestigation: (patientId, id, note) => request(`/patients/${enc(patientId)}/investigations/${enc(id)}/review`, { method: 'POST', body: { note: note || null } }),
  deleteInvestigation: (patientId, id) => request(`/patients/${enc(patientId)}/investigations/${enc(id)}`, { method: 'DELETE' }),
  addVitals: (patientId, body) => request(`/patients/${enc(patientId)}/vitals`, { method: 'POST', body }),
  vitalsReading: (patientId, id) => request(`/patients/${enc(patientId)}/vitals/${enc(id)}`),
  setDiabetic: (patientId, diabetic) => request(`/patients/${enc(patientId)}/vitals-settings`, { method: 'PUT', body: { diabetic } }),

  // Live location + safe zone
  location: (patientId, minutes = 120) => request(`/patients/${enc(patientId)}/location`, { query: { minutes } }),
  trackerSetup: (patientId) => request(`/patients/${enc(patientId)}/tracker`),
  createTracker: (patientId, label) => request(`/patients/${enc(patientId)}/tracker`, { method: 'POST', body: { label } }),
  removeTracker: (patientId) => request(`/patients/${enc(patientId)}/tracker`, { method: 'DELETE' }),
  setSafeZone: (patientId, body) => request(`/patients/${enc(patientId)}/safe-zone`, { method: 'PUT', body }),
  // public: the tracker page posts with the device key, no sign-in
  sendFix: (body) => request('/track', { method: 'POST', body }),

  // Counselling for caregivers
  myCounselling: () => request('/me/counselling-requests'),
  askCounselling: (body) => request('/me/counselling-requests', { method: 'POST', body }),
  cancelCounselling: (id) => request(`/me/counselling-requests/${enc(id)}/cancel`, { method: 'POST' }),
  counsellorRequests: () => request('/counsellor/requests'),
  updateSession: (id, body) => request(`/counsellor/requests/${enc(id)}`, { method: 'PATCH', body }),
  adminCounselling: (status = 'active') => request('/admin/counselling-requests', { query: { status } }),
  adminCounsellors: () => request('/admin/counsellors'),
  assignCounsellor: (id, counsellorUserId) => request(`/admin/counselling-requests/${enc(id)}/assign`, { method: 'POST', body: { counsellor_user_id: counsellorUserId } }),

  // Escalate emergency + 24x7 desk
  raiseEmergency: (patientId, body) => request(`/patients/${enc(patientId)}/emergencies`, { method: 'POST', body }),
  patientEmergencies: (patientId) => request(`/patients/${enc(patientId)}/emergencies`),
  emergencies: (status = 'open') => request('/emergencies', { query: { status } }),
  emergency: (id) => request(`/emergencies/${enc(id)}`),
  emergencyStep: (id, key) => request(`/emergencies/${enc(id)}/steps/${enc(key)}`, { method: 'POST', body: {} }),
  emergencyScenario: (id, kind) => request(`/emergencies/${enc(id)}/scenario`, { method: 'POST', body: { kind } }),
  emergencyNote: (id, body) => request(`/emergencies/${enc(id)}/notes`, { method: 'POST', body }),
  closeEmergency: (id, body) => request(`/emergencies/${enc(id)}/close`, { method: 'POST', body }),
  cancelEmergency: (id, reason) => request(`/emergencies/${enc(id)}/cancel`, { method: 'POST', body: { reason } }),
}
