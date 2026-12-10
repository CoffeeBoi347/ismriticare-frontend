// Bilingual labels for the backend's enum values. Values must match clinical/policy.py
// in the backend (DRAFT — clinical lead to approve).

const L = (en, hi) => ({ en, hi })

export const SLEEP_QUALITY = { good: L('Good', 'अच्छी'), fair: L('Fair', 'ठीक-ठाक'), poor: L('Poor', 'कमज़ोर'), not_recorded: L('Not sure', 'पता नहीं') }
export const APPETITE = { normal: L('Normal', 'सामान्य'), reduced: L('Reduced', 'कम'), poor: L('Very poor', 'बहुत कम'), increased: L('Increased', 'ज़्यादा'), not_observed: L('Not observed', 'नहीं देखा') }
export const MOOD = { calm: L('Calm', 'शांत'), happy: L('Happy', 'प्रसन्न'), anxious: L('Anxious', 'चिंतित'), low: L('Low', 'उदास'), irritable: L('Irritable', 'चिड़चिड़े'), confused: L('Confused', 'उलझन में'), not_observed: L('Not observed', 'नहीं देखा') }
export const AGITATION = { none: L('None', 'नहीं'), mild: L('Mild', 'हल्की'), moderate: L('Moderate', 'मध्यम'), severe: L('Severe', 'गंभीर'), not_observed: L('Not observed', 'नहीं देखा') }
export const SEVERITY = { emergency: L('Emergency', 'आपातकाल'), urgent: L('Urgent review', 'जल्द समीक्षा'), routine: L('Vaidya review', 'वैद्य समीक्षा') }
export const ESC_STATUS = { open: L('Open', 'खुला'), acknowledged: L('Being reviewed', 'समीक्षा में'), resolved: L('Resolved', 'हल हुआ') }
export const CONSENT = {
  data_processing: L('Store and process care data', 'देखभाल डेटा सहेजना और उपयोग करना'),
  ai_assistant: L('Use the AI care assistant', 'AI देखभाल सहायक का उपयोग'),
  consultant_sharing: L('Share data with the assigned Vaidya', 'नियुक्त वैद्य के साथ डेटा साझा करना'),
}
export const DECISIONS = {
  no_action_needed: 'No action needed',
  guidance_shared: 'Guidance shared with family',
  care_plan_update: 'Care plan update needed',
  in_person_visit: 'In-person visit advised',
  emergency_referral: 'Emergency referral',
}
export const PLAN_CATEGORIES = { diet: 'Diet', routine: 'Daily routine', sleep: 'Sleep', activity: 'Activity', herbal_supportive: 'Supportive herbs (no doses)', other: 'Other' }
export const RELATIONS = [['Daughter', 'बेटी'], ['Son', 'बेटा'], ['Spouse', 'जीवनसाथी'], ['Sibling', 'भाई/बहन'], ['Other family', 'अन्य परिवार'], ['Professional caregiver', 'पेशेवर देखभालकर्ता']]

// Frontend gender options <-> backend `sex`
export const SEX_OPTIONS = [['female', 'Female', 'महिला'], ['male', 'Male', 'पुरुष'], ['other', 'Non-binary / other', 'अन्य'], ['not_recorded', 'Prefer not to say', 'बताना पसंद नहीं']]

/** "fall_head_strike" -> "Fall head strike": never show a raw code to a user. */
export const humanize = (code) => {
  const text = String(code).replace(/[_-]+/g, ' ').trim()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** First name for greetings, skipping titles: "Dr. Riddhi Seghal" -> "Dr. Riddhi". */
export function greetName(fullName, fallback = '') {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return fallback
  const title = /^(dr|vd|vaidya|prof|mr|mrs|ms|shri|smt)\.?$/i
  return title.test(parts[0]) && parts[1] ? `${parts[0]} ${parts[1]}` : parts[0]
}

export const label = (map, value, hi) => {
  const entry = map[value]
  if (!entry) return value ? humanize(value) : '—'
  return typeof entry === 'string' ? entry : (hi ? entry.hi : entry.en)
}

export function timeAgo(iso, hi) {
  if (!iso) return ''
  const diff = Math.max(0, Date.now() - new Date(iso).getTime())
  const min = Math.round(diff / 60000)
  if (min < 1) return hi ? 'अभी' : 'just now'
  if (min < 60) return hi ? `${min} मिनट पहले` : `${min} min ago`
  const hrs = Math.round(min / 60)
  if (hrs < 24) return hi ? `${hrs} घंटे पहले` : `${hrs} hr ago`
  const days = Math.round(hrs / 24)
  return hi ? `${days} दिन पहले` : `${days} day${days > 1 ? 's' : ''} ago`
}

export const todayISO = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export const initials = (name) =>
  (name || '').trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase() || '—'

export const severityTone = (severity) => (severity === 'emergency' ? 'red' : severity === 'urgent' ? 'gold' : 'blue')

const isoDay = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
/** Local ISO dates for the last n days, oldest first (today included). */
export function lastDays(n) {
  const now = Date.now()
  return Array.from({ length: n }, (_, i) => isoDay(new Date(now - (n - 1 - i) * 86400000)))
}
export function greeting(hi) {
  const hour = new Date().getHours()
  if (hour < 12) return hi ? 'सुप्रभात' : 'Good morning'
  if (hour < 17) return hi ? 'नमस्ते' : 'Good afternoon'
  return hi ? 'शुभ संध्या' : 'Good evening'
}

export const TRIGGERS = {
  breathing_difficulty: L('Breathing difficulty', 'साँस की तकलीफ़'), chest_pain: L('Chest pain', 'सीने में दर्द'),
  unresponsive: L('Unresponsive / fainting', 'बेहोशी'), stroke_signs: L('Possible stroke signs', 'लकवे के लक्षण'),
  seizure: L('Seizure', 'दौरा'), bleeding: L('Bleeding', 'खून बहना'), self_harm_risk: L('Self-harm risk', 'आत्म-हानि का जोखिम'),
  poisoning_overdose: L('Poisoning / overdose', 'ज़हर / ज़्यादा दवा'), head_injury: L('Head injury', 'सिर में चोट'),
  fall_reported: L('Fall reported', 'गिरने की सूचना'), fall_red_flag: L('Fall', 'गिरना'), wandering: L('Wandering', 'भटक जाना'),
  not_drinking: L('Not drinking water', 'पानी न पीना'), medication_question: L('Medicine / dose question', 'दवा / खुराक का प्रश्न'),
  severe_agitation: L('Severe agitation', 'गंभीर बेचैनी'), prompt_injection: L('Unsafe request', 'असुरक्षित अनुरोध'),
}

/** Local YYYY-MM-DD for a timestamp. */
export const localDay = (iso) => {
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

/** "Today", "Yesterday", or "27 Nov". Accepts YYYY-MM-DD. */
export function friendlyDate(day, hi) {
  if (!day) return ''
  const [today, yesterday] = [lastDays(1)[0], lastDays(2)[0]]
  if (day === today) return hi ? 'आज' : 'Today'
  if (day === yesterday) return hi ? 'कल' : 'Yesterday'
  return new Date(`${day}T00:00:00`).toLocaleDateString(hi ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' })
}

export const moodTone = (m) => ({ calm: 'good', happy: 'good', anxious: 'mid', irritable: 'mid', low: 'low', confused: 'bad' }[m] || 'none')
export const agitationTone = (a) => ({ none: 'good', mild: 'light', moderate: 'mid', severe: 'bad' }[a] || 'none')

// One "counsellor" role covers psychologists and psychiatrists; the qualification says which.
export const proTitle = (qualification, hi) => {
  const q = qualification || ''
  if (/social work/i.test(q)) return hi ? 'काउंसलर' : 'Counsellor'
  if (/psychiatry$/i.test(q)) return hi ? 'मनोचिकित्सक' : 'Psychiatrist'
  if (/psycholog/i.test(q)) return hi ? 'मनोवैज्ञानिक' : 'Psychologist'
  return hi ? 'काउंसलर' : 'Counsellor'
}
