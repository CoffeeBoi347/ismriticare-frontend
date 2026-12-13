import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { api } from './api'
import { useLoad } from './hooks'
import {
  AGITATION, APPETITE, ESC_STATUS, MOOD, SEVERITY, SLEEP_QUALITY, TRIGGERS,
  label, lastDays, localDay,
} from './labels'
import { ADL_BANDS, COG_BANDS, DOSHAS } from './assessmentData'
import { ErrorNote, Icon, Loading } from './ui'
import { TrendChart } from './viz'
import { actionText, caseloadRows } from './caseload'
import { assessmentHistory, averageSleep, compactSleepChange, daysForWeek, latestAssessments, sortedByObservedOn, weekStats } from './reportData'

const EMPTY_LIST = []
const T = (language, en, hi) => language === 'hi' ? hi : language === 'both' ? `${en} / ${hi}` : en
const recorded = (value) => value === null || value === undefined || value === '' ? 'Not recorded' : value
const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || ''
const phoneDigits = (phone) => String(phone || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '')
const validPhone = (phone) => /^[6-9]\d{9}$/.test(phoneDigits(phone))
const formatPhone = (phone) => {
  const digits = phoneDigits(phone)
  return digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : phone || ''
}
const formatDate = (day, language) => day
  ? new Date(`${day}T00:00:00`).toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  : 'Not recorded'
const sexText = (sex, language) => ({
  female: T(language, 'Female', 'महिला'),
  male: T(language, 'Male', 'पुरुष'),
  other: T(language, 'Other', 'अन्य'),
  not_recorded: T(language, 'Not recorded', 'दर्ज नहीं'),
}[sex] || recorded(sex))
const mapLabels = (counts, map, language) => Object.entries(counts).length
  ? Object.entries(counts).map(([key, count]) => `${label(map, key, language === 'hi')}: ${count}`).join(' · ')
  : T(language, 'Not observed', 'नहीं देखा')

export default function PrintWorkspace({ patientId, me, hi, type, onBack, role = 'caregiver' }) {
  const [languageChoice, setLanguageChoice] = useState(null)
  const [weekOffset, setWeekOffset] = useState(0)
  const [contacts, setContacts] = useState([])
  const [cardContact, setCardContact] = useState({ name: '', relation: '', phone: '', secondPhone: '' })
  const [qr, setQr] = useState({ src: '', error: '', text: '' })
  const patient = useLoad(() => api.getPatient(patientId), patientId)
  const needsTeam = ['qr', 'emergency', 'doctor'].includes(type)
  const needsReportData = ['weekly', 'doctor'].includes(type)
  const team = useLoad(() => api.team(patientId), needsTeam ? patientId : null)
  const logs = useLoad(() => api.listLogs(patientId, { from: lastDays(30)[0], limit: 100 }), needsReportData ? patientId : null)
  const escalations = useLoad(() => api.escalations(patientId, { limit: 50 }), needsReportData ? patientId : null)
  const assessments = useLoad(() => api.assessments(patientId), needsReportData ? patientId : null)
  const plans = useLoad(() => api.carePlans(patientId, 'current'), needsReportData ? patientId : null)

  const language = languageChoice || (type === 'doctor' ? 'en' : patient.data?.preferred_language || (hi ? 'hi' : 'en'))
  const reportLogs = logs.data?.items || EMPTY_LIST
  const events = escalations.data?.items || EMPTY_LIST
  const selectedWeek = useMemo(() => daysForWeek(weekOffset), [weekOffset])
  const previousWeek = useMemo(() => daysForWeek(weekOffset - 1), [weekOffset])
  const currentStats = useMemo(() => weekStats(reportLogs, selectedWeek, events), [reportLogs, selectedWeek, events])
  const previousStats = useMemo(() => weekStats(reportLogs, previousWeek, events), [reportLogs, previousWeek, events])
  const days30 = useMemo(() => lastDays(30), [])
  const logs30 = useMemo(() => sortedByObservedOn(reportLogs.filter((log) => days30.includes(log.observed_on))), [reportLogs, days30])
  const teamData = team.data || { caregivers: [], consultants: [] }
  const currentPlan = plans.data?.[0]
  const loadables = [patient, ...(needsTeam ? [team] : []), ...(needsReportData ? [logs, escalations, assessments, plans] : [])]
  const loading = loadables.some((item) => item.loading && !item.data)
  const printErrors = loadables.filter((item) => item.error).map((item) => item.error)
  const isQr = type === 'qr'
  const printReady = !loading && !printErrors.length && !!patient.data
    && (isQr ? validPhone(cardContact.phone) && (!cardContact.secondPhone || validPhone(cardContact.secondPhone)) && !!cardContact.name.trim() && !!cardContact.relation.trim() && !!qr.src && !qr.error && qr.text === qrText && qrText.length < 250
      : type === 'emergency' ? !!team.data
        : !!logs.data && !!escalations.data && !!assessments.data && !!plans.data)

  useEffect(() => {
    if (!team.data) return
    const caregiver = team.data.caregivers.find((person) => person.is_me)
    setContacts(team.data.caregivers.map((person) => ({
      name: person.full_name || '',
      relation: person.detail || '',
      phone: person.phone || (person.is_me ? me.phone : '') || '',
    })))
    setCardContact((current) => ({
      ...current,
      name: me.full_name || caregiver?.full_name || '',
      relation: caregiver?.detail || current.relation,
      phone: me.phone || caregiver?.phone || current.phone,
    }))
  }, [team.data, me.full_name, me.phone])

  useEffect(() => {
    if (!patient.data) return
    setCardContact((current) => ({ ...current, patientName: current.patientName || firstName(patient.data.full_name) }))
  }, [patient.data])

  const qrText = useMemo(() => {
    const name = cardContact.patientName?.trim() || firstName(patient.data?.full_name)
    const phone = formatPhone(cardContact.phone)
    const second = validPhone(cardContact.secondPhone) ? ` Also ${formatPhone(cardContact.secondPhone)}.` : ''
    const english = `I am ${name}. I have memory loss and may get lost. Call ${cardContact.relation} ${cardContact.name} at ${phone}.${second} If unwell, call 112. Ambulance 108.`
    const hindi = `मैं ${name} हूँ। मुझे याददाश्त की परेशानी है। कृपया ${cardContact.relation} ${cardContact.name} को ${phone} पर कॉल करें।${validPhone(cardContact.secondPhone) ? ` दूसरा नंबर ${formatPhone(cardContact.secondPhone)}।` : ''} तबीयत बिगड़े तो 112, एम्बुलेंस 108।`
    return language === 'hi' ? hindi : language === 'both' ? `${english}\n${hindi}` : english
  }, [patient.data?.full_name, cardContact, language])

  useEffect(() => {
    if (!isQr || !qrText.trim()) return undefined
    if (qrText.length >= 250) {
      setQr({ src: '', error: 'QR message must stay under 250 characters. Remove the optional second phone or shorten a name.', text: qrText })
      return undefined
    }
    let active = true
    setQr({ src: '', error: '', text: qrText })
    QRCode.toString(qrText, { type: 'svg', errorCorrectionLevel: 'M', margin: 1 })
      .then((svg) => { if (active) setQr({ src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, error: '', text: qrText }) })
      .catch((error) => { if (active) setQr({ src: '', error: error.message || 'Could not generate the QR code.', text: qrText }) })
    return () => { active = false }
  }, [isQr, qrText])

  const toolbarTitle = {
    qr: T(language, 'QR “Find me” card', 'QR “मुझे ढूँढें” कार्ड'),
    emergency: T(language, 'Emergency info sheet', 'आपातकालीन जानकारी पत्र'),
    weekly: T(language, 'Weekly care report', 'साप्ताहिक देखभाल रिपोर्ट'),
    doctor: T(language, 'Doctor-visit summary', 'डॉक्टर से मिलने का सारांश'),
  }[type]
  const languageOptions = isQr
    ? [['en', 'English'], ['hi', 'हिन्दी'], ['both', 'English + हिन्दी']]
    : [['en', 'English'], ['hi', 'हिन्दी']]

  return <PrintShell
    title={toolbarTitle} language={language} languageOptions={languageOptions}
    onLanguageChange={setLanguageChoice} onBack={onBack} ready={printReady}
  >
    {printErrors.map((error, index) => <ErrorNote key={index} error={error} />)}
    {loading && <div className="screen-only"><Loading hi={language === 'hi'} /></div>}
    {!loading && !printErrors.length && patient.data && <>
      {isQr && <QrForm language={language} contact={cardContact} setContact={setCardContact} text={qrText} qrError={qr.error} />}
      {type === 'emergency' && <ContactForm language={language} contacts={contacts} setContacts={setContacts} />}
      {type === 'weekly' && <div className="print-week-controls screen-only">
        <button className="secondary-btn" onClick={() => setWeekOffset((offset) => offset - 1)}>{T(language, '← Previous week', '← पिछला सप्ताह')}</button>
        <span>{formatDate(selectedWeek[0], language)} – {formatDate(selectedWeek[6], language)}</span>
        <button className="secondary-btn" onClick={() => setWeekOffset((offset) => Math.min(0, offset + 1))} disabled={weekOffset === 0}>{T(language, 'Next week →', 'अगला सप्ताह →')}</button>
      </div>}

      <div className={`print-pages ${type === 'qr' ? 'print-cards' : ''}`}>
        {isQr && <QrCards patient={patient.data} contact={cardContact} text={qrText} qrSrc={qr.src} language={language} />}
        {type === 'emergency' && <EmergencySheet patient={patient.data} team={teamData} contacts={contacts} language={language} />}
        {type === 'weekly' && <WeeklyReport
          patient={patient.data} logs={reportLogs} escalations={events} assessments={assessments.data || []}
          plan={currentPlan} days={selectedWeek} currentStats={currentStats} previousStats={previousStats}
          language={language} weekOffset={weekOffset}
        />}
        {type === 'doctor' && <DoctorSummary
          patient={patient.data} team={teamData} logs={logs30} escalations={events} assessments={assessments.data || []}
          plan={currentPlan} days={days30} language={language} role={role}
        />}
      </div>
    </>}
  </PrintShell>
}

export function PrintShell({ title, language, languageOptions, onLanguageChange, onBack, ready, children }) {
  return <div className="print-root">
    <div className="print-toolbar">
      <button className="secondary-btn" onClick={onBack}><Icon name="arrow" size={16} /> {T(language, 'Back', 'वापस')}</button>
      <strong>{title}</strong>
      <label>{T(language, 'Language', 'भाषा')}
        <select value={language} onChange={(event) => onLanguageChange(event.target.value)}>
          {languageOptions.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
      </label>
      <button className="primary-btn" onClick={() => window.print()} disabled={!ready}><Icon name="report" size={17} /> {T(language, 'Print / Save PDF', 'प्रिंट / PDF सहेजें')}</button>
    </div>
    {children}
  </div>
}

function QrForm({ language, contact, setContact, text, qrError }) {
  const update = (key) => (event) => setContact((value) => ({ ...value, [key]: event.target.value }))
  const invalid = (contact.phone && !validPhone(contact.phone)) || (contact.secondPhone && !validPhone(contact.secondPhone))
  return <section className="print-form panel screen-only">
    <h2>{T(language, 'Card details (printed only; nothing is saved)', 'कार्ड की जानकारी (केवल प्रिंट होगी; सहेजी नहीं जाएगी)')}</h2>
    <div className="print-form-grid">
      <label>{T(language, 'Name on card', 'कार्ड पर नाम')}<input value={contact.patientName || ''} onChange={update('patientName')} placeholder={T(language, 'Patient first name', 'मरीज़ का पहला नाम')} maxLength={40} /></label>
      <label>{T(language, 'Contact name', 'संपर्क का नाम')}<input value={contact.name} onChange={update('name')} maxLength={40} /></label>
      <label>{T(language, 'Relation', 'संबंध')}<input value={contact.relation} onChange={update('relation')} maxLength={30} required /></label>
      <label>{T(language, 'Phone', 'फ़ोन')}<input type="tel" inputMode="tel" value={contact.phone} onChange={update('phone')} placeholder={T(language, 'Type a 10-digit mobile', '10 अंकों का मोबाइल लिखें')} /></label>
      <label>{T(language, 'Second phone (optional)', 'दूसरा फ़ोन (वैकल्पिक)')}<input type="tel" inputMode="tel" value={contact.secondPhone} onChange={update('secondPhone')} placeholder={T(language, 'Optional', 'वैकल्पिक')} /></label>
    </div>
    <p>{T(language, 'QR message', 'QR संदेश')}: {text}</p>
    {(!contact.name.trim() || !contact.relation.trim()) && <p className="print-form-error" role="alert">{T(language, 'Add a contact name and relation to enable printing.', 'प्रिंट सक्षम करने के लिए संपर्क का नाम और संबंध भरें।')}</p>}
    {!contact.phone.trim() && <p className="print-form-error" role="alert">{T(language, 'Add the phone number to call. It is empty right now.', 'कॉल करने का फ़ोन नंबर भरें। अभी यह खाली है।')}</p>}
    {invalid && <p className="print-form-error" role="alert">{T(language, 'That doesn’t look like an Indian mobile number: 10 digits starting 6–9 (with or without +91).', 'यह भारतीय मोबाइल नंबर नहीं लगता: 6–9 से शुरू होने वाले 10 अंक (+91 के साथ या बिना)।')}</p>}
    {qrError && <p className="print-form-error" role="alert">{qrError}</p>}
  </section>
}

function QrCards({ patient, contact, text, qrSrc, language }) {
  const displayName = contact.patientName?.trim() || firstName(patient.full_name)
  return Array.from({ length: 4 }, (_, index) => <article className="find-card" key={index}>
    <div className="find-card-qr">{qrSrc && <img src={qrSrc} alt="QR code with the card's emergency contact message" />}</div>
    <div className="find-card-copy">
      <span className="find-card-name">{displayName}</span>
      <strong>{T(language, 'I have memory loss', 'मुझे याददाश्त की परेशानी है')}</strong>
      <span>{T(language, 'Please call', 'कृपया कॉल करें')} {contact.relation} {contact.name}</span>
      <b className="find-card-phone">{formatPhone(contact.phone)}</b>
      {validPhone(contact.secondPhone) && <small>{T(language, 'Also', 'दूसरा नंबर')}: {formatPhone(contact.secondPhone)}</small>}
      <small>{T(language, 'Emergency: 112 · Ambulance: 108', 'आपातकाल: 112 · एम्बुलेंस: 108')}</small>
    </div>
    <span className="sr-only">{text}</span>
  </article>)
}

function ContactForm({ language, contacts, setContacts }) {
  const update = (index, key, value) => setContacts((items) => items.map((item, row) => row === index ? { ...item, [key]: value } : item))
  return <section className="print-form panel screen-only">
    <h2>{T(language, 'Review and edit printed caregiver contacts', 'प्रिंट होने वाले देखभालकर्ता संपर्क जाँचें और बदलें')}</h2>
    <p>{T(language, 'These edits apply to this print only.', 'ये बदलाव केवल इस प्रिंट के लिए हैं।')}</p>
    <div className="print-contact-editor">{contacts.map((contact, index) => <div className="print-contact-row" key={`${index}-${contact.name}`}>
      <label>{T(language, 'Caregiver name', 'देखभालकर्ता का नाम')}<input value={contact.name} onChange={(event) => update(index, 'name', event.target.value)} maxLength={80} /></label>
      <label>{T(language, 'Relation', 'संबंध')}<input value={contact.relation} onChange={(event) => update(index, 'relation', event.target.value)} maxLength={60} /></label>
      <label>{T(language, 'Phone', 'फ़ोन')}<input type="tel" value={contact.phone} onChange={(event) => update(index, 'phone', event.target.value)} /></label>
    </div>)}</div>
    <button className="secondary-btn" type="button" onClick={() => setContacts((items) => [...items, { name: '', relation: '', phone: '' }])} disabled={contacts.length >= 5}><Icon name="plus" size={16} /> {T(language, 'Add caregiver contact', 'देखभालकर्ता संपर्क जोड़ें')}</button>
  </section>
}

function EmergencySheet({ patient, team, contacts, language }) {
  const caregivers = contacts.length ? contacts : team.caregivers.map((person) => ({ name: person.full_name, relation: person.detail, phone: person.phone }))
  return <article className="print-page emergency-sheet">
    <PrintHeading eyebrow={T(language, 'Keep visible for family or emergency responders', 'परिवार या आपातकालीन सहायता के लिए पास रखें')} title={T(language, 'Emergency information', 'आपातकालीन जानकारी')} patient={patient} language={language} />
    <div className="emergency-alert">{T(language, 'Memory loss: please speak slowly and allow extra time.', 'याददाश्त की परेशानी: धीरे बोलें और जवाब के लिए समय दें।')}</div>
    <section className="emergency-allergies"><h2>{T(language, 'Allergies', 'एलर्जी')}</h2><p>{patient.allergies?.trim() || T(language, 'No allergies recorded', 'कोई एलर्जी दर्ज नहीं')}</p></section>
    <div className="emergency-columns">
      <section><h2>{T(language, 'Conditions', 'स्थितियाँ')}</h2><p>{listText(patient.conditions, language)}</p></section>
      <section><h2>{T(language, 'Current medicines', 'वर्तमान दवाएँ')}</h2><p>{recorded(patient.current_medicines)}</p></section>
    </div>
    <section className="emergency-treatment"><h2>{T(language, 'Current treatment', 'वर्तमान उपचार')}</h2><p>{recorded(patient.current_treatment)}</p></section>
    <section className="emergency-contacts">
      <h2>{T(language, 'People to contact', 'संपर्क व्यक्ति')}</h2>
      <div className="emergency-contact-list">{caregivers.map((contact, index) => <div key={`${contact.name}-${index}`}>
        <strong>{recorded(contact.name)}</strong><span>{recorded(contact.relation)}</span><b>{formatPhone(contact.phone) || T(language, 'Not recorded', 'दर्ज नहीं')}</b>
      </div>)}
        {!caregivers.length && <p>{T(language, 'Not recorded', 'दर्ज नहीं')}</p>}
      </div>
      <p><strong>{T(language, 'Treating clinician', 'उपचार करने वाले चिकित्सक')}:</strong> {recorded(patient.treating_clinician)}</p>
      <p><strong>{T(language, 'iSmritiCare Vaidya', 'iSmritiCare वैद्य')}:</strong> {team.consultants.map((person) => person.full_name).filter(Boolean).join(', ') || T(language, 'Not recorded', 'दर्ज नहीं')}</p>
    </section>
    <div className="emergency-numbers"><strong>112</strong><span>{T(language, 'Emergency', 'आपातकाल')}</span><strong>108</strong><span>{T(language, 'Ambulance', 'एम्बुलेंस')}</span></div>
    <PrintFooter language={language} />
  </article>
}

function WeeklyReport({ patient, logs, escalations, assessments, plan, days, currentStats, previousStats, language, weekOffset }) {
  const comparison = compactSleepChange(currentStats.averageSleep, previousStats.averageSleep)
  const latest = latestAssessments(assessments)
  const moodText = mapLabels(currentStats.moods, MOOD, language)
  const appetiteText = mapLabels(currentStats.appetite, APPETITE, language)
  const agitationText = mapLabels(currentStats.agitation, AGITATION, language)
  const datedEvents = escalations.filter((event) => {
    const day = event.source === 'daily_log'
      ? logs.find((log) => log.log_id === event.source_id)?.observed_on
      : event.created_at ? localDay(event.created_at) : null
    return days.includes(day)
  })
  const eventLogs = new Map(logs.map((log) => [log.log_id, log]))
  const weekLogs = sortedByObservedOn(currentStats.logs)
  const notes = weekLogs.filter((log) => log.note?.trim())
  return <article className="print-page weekly-report">
    <PrintHeading
      eyebrow={T(language, 'Family observations · not a diagnosis', 'परिवार के अवलोकन · निदान नहीं')}
      title={T(language, 'Weekly care report', 'साप्ताहिक देखभाल रिपोर्ट')}
      patient={patient}
      language={language}
    />
    <div className="print-report-period">{formatDate(days[0], language)} – {formatDate(days[6], language)}{weekOffset ? ` · ${T(language, `Week ${weekOffset}`, `सप्ताह ${Math.abs(weekOffset)}`)}` : ''}</div>
    <section className="weekly-glance">
      <Stat label={T(language, 'Check-ins', 'चेक-इन')} value={`${currentStats.checkIns}/7`} note={T(language, 'days logged', 'दिन दर्ज')} />
      <Stat label={T(language, 'Average sleep', 'औसत नींद')} value={currentStats.averageSleep == null ? '—' : `${currentStats.averageSleep.toFixed(1)} h`} note={comparison == null ? T(language, 'No week comparison', 'तुलना उपलब्ध नहीं') : `${comparison > 0 ? '+' : ''}${comparison.toFixed(1)} h ${T(language, 'vs previous week', 'पिछले सप्ताह से')}`} />
      <Stat label={T(language, 'Alerts this week', 'इस सप्ताह अलर्ट')} value={datedEvents.length} note={T(language, 'review with care team', 'देखभाल टीम से समीक्षा करें')} />
      <Stat label={T(language, 'Falls this week', 'इस सप्ताह गिरना')} value={currentStats.falls.length} note={currentStats.falls.map((day) => formatDate(day, language)).join(', ') || T(language, 'None reported', 'कोई सूचना नहीं')} />
    </section>
    <section className="print-section weekly-trend">
      <h2>{T(language, 'Seven-day trend', 'सात दिन का रुझान')}</h2>
      {currentStats.checkIns
        ? <TrendChart days={days} logs={weekLogs} escalations={datedEvents} planApprovedAt={plan?.approved_at} hi={language === 'hi'} />
        : <p className="print-empty">{T(language, 'No check-ins this week', 'इस सप्ताह कोई चेक-इन नहीं')}</p>}
    </section>
    <section className="print-section weekly-labels">
      <h2>{T(language, 'Mood, appetite and agitation', 'मनोदशा, भूख और बेचैनी')}</h2>
      <p><strong>{T(language, 'Mood', 'मनोदशा')}:</strong> {moodText}</p>
      <p><strong>{T(language, 'Appetite', 'भूख')}:</strong> {appetiteText}</p>
      <p><strong>{T(language, 'Agitation', 'बेचैनी')}:</strong> {agitationText}</p>
      <p><strong>{T(language, 'Poor-sleep nights', 'कम नींद वाली रातें')}:</strong> {currentStats.poorSleep}</p>
    </section>
    <section className="print-section weekly-events">
      <h2>{T(language, 'Alerts', 'अलर्ट')}</h2>
      {datedEvents.length ? <table className="print-table"><thead><tr>
        <th>{T(language, 'Date', 'तारीख')}</th><th>{T(language, 'Trigger', 'कारण')}</th><th>{T(language, 'Severity', 'गंभीरता')}</th><th>{T(language, 'Status', 'स्थिति')}</th>
      </tr></thead><tbody>{datedEvents.map((event) => <tr key={event.escalation_id}>
        <td>{formatDate(event.source === 'daily_log' ? eventLogs.get(event.source_id)?.observed_on : event.created_at ? localDay(event.created_at) : null, language)}</td>
        <td>{label(TRIGGERS, event.trigger_type, language === 'hi')}</td>
        <td>{label(SEVERITY, event.severity, language === 'hi')}</td>
        <td>{label(ESC_STATUS, event.status, language === 'hi')}</td>
      </tr>)}</tbody></table> : <p className="print-empty">{T(language, 'No alerts this week', 'इस सप्ताह कोई अलर्ट नहीं')}</p>}
    </section>
    {latest.length > 0 && <section className="print-section">
      <h2>{T(language, 'Latest assessments', 'नवीनतम आकलन')}</h2>
      <AssessmentTable items={latest} language={language} />
    </section>}
    {plan && <section className="print-section">
      <h2>{T(language, `Current care plan · ${plan.title}`, `वर्तमान देखभाल योजना · ${plan.title}`)}</h2>
      <ul className="print-recommendations">{(plan.recommendations || []).slice(0, 5).map((recommendation, index) => <li key={index}>{language === 'hi' ? recommendation.text_hi || recommendation.text_en : recommendation.text_en || recommendation.text_hi}</li>)}</ul>
    </section>}
    {notes.length > 0 && <section className="print-section weekly-notes">
      <h2>{T(language, 'Caregiver notes', 'देखभालकर्ता के नोट')}</h2>
      <ul>{notes.map((log) => <li key={log.log_id}><strong>{formatDate(log.observed_on, language)}:</strong> {log.note}</li>)}</ul>
    </section>}
    <PrintFooter language={language} />
  </article>
}

function DoctorSummary({ patient, team, logs, escalations, assessments, plan, days, language, role }) {
  const mean = averageSleep(logs)
  const checkInDays = new Set(logs.map((log) => log.observed_on)).size
  const week = logs.filter((log) => days.slice(-7).includes(log.observed_on))
  const prior = logs.filter((log) => days.slice(-14, -7).includes(log.observed_on))
  const change = compactSleepChange(averageSleep(week), averageSleep(prior))
  const poorNights = logs.filter((log) => log.sleep?.quality === 'poor').length
  const falls = logs.filter((log) => log.falls?.occurred)
  const agitation = logs.filter((log) => log.agitation && log.agitation !== 'not_observed').length
  const recentEvents = escalations.filter((event) => !event.created_at || days.includes(localDay(event.created_at)))
  const history = assessmentHistory(assessments)
  const caregivers = team.caregivers || []
  const recommendations = plan?.recommendations || []
  const dayLabels = [days[0], days[days.length - 1]]
  return <article className="print-page doctor-summary">
    <PrintHeading eyebrow={T(language, 'For the treating clinician · family observations, not a diagnosis', 'चिकित्सक के लिए · परिवार के अवलोकन, निदान नहीं')} title={T(language, 'Doctor-visit summary', 'डॉक्टर से मिलने का सारांश')} patient={patient} language={language} />
    <div className="doctor-period">{formatDate(dayLabels[0], language)} – {formatDate(dayLabels[1], language)} · {caregivers.map((person) => person.full_name).filter(Boolean).join(', ') || T(language, 'Caregiver not recorded', 'देखभालकर्ता दर्ज नहीं')}</div>
    <div className="doctor-profile print-section">
      <p><strong>{T(language, 'Conditions', 'स्थितियाँ')}:</strong> {listText(patient.conditions, language)}</p>
      <p><strong>{T(language, 'Medicines', 'दवाएँ')}:</strong> {recorded(patient.current_medicines)}</p>
      <p><strong>{T(language, 'Allergies', 'एलर्जी')}:</strong> {patient.allergies?.trim() || T(language, 'No allergies recorded', 'कोई एलर्जी दर्ज नहीं')}</p>
      <p><strong>{T(language, 'Treatment', 'उपचार')}:</strong> {recorded(patient.current_treatment)}</p>
    </div>
    <section className="print-section doctor-glance">
      <h2>{T(language, 'Last 30 days', 'पिछले 30 दिन')}</h2>
      <div className="doctor-metrics">
        <Stat label={T(language, 'Check-ins', 'चेक-इन')} value={`${checkInDays}/30`} note={T(language, 'days logged', 'दिन दर्ज')} />
        <Stat label={T(language, 'Average sleep', 'औसत नींद')} value={mean == null ? '—' : `${mean.toFixed(1)} h`} note={change == null ? T(language, 'No week comparison', 'तुलना उपलब्ध नहीं') : `${change > 0 ? '↑' : change < 0 ? '↓' : '→'} ${Math.abs(change).toFixed(1)} h ${T(language, 'vs prior week', 'पिछले सप्ताह से')}`} />
        <Stat label={T(language, 'Poor-sleep nights', 'कम नींद वाली रातें')} value={poorNights} note={T(language, 'recorded as poor', 'कम दर्ज')} />
        <Stat label={T(language, 'Agitation days', 'बेचैनी के दिन')} value={agitation} note={`${falls.length} ${T(language, 'falls', 'गिरना')}`} />
      </div>
    </section>
    <section className="print-section">
      <h2>{T(language, 'Check-in record', 'चेक-इन रिकॉर्ड')}</h2>
      {logs.length ? <table className="print-table"><thead><tr>
        <th>{T(language, 'Date', 'तारीख')}</th><th>{T(language, 'Sleep', 'नींद')}</th><th>{T(language, 'Mood / appetite', 'मनोदशा / भूख')}</th><th>{T(language, 'Agitation / fall', 'बेचैनी / गिरना')}</th>
      </tr></thead><tbody>{logs.slice(-10).reverse().map((log) => <tr key={log.log_id}>
        <td>{formatDate(log.observed_on, language)}</td>
        <td>{log.sleep?.duration_minutes != null ? `${(log.sleep.duration_minutes / 60).toFixed(1)} h` : label(SLEEP_QUALITY, log.sleep?.quality, language === 'hi')}</td>
        <td>{label(MOOD, log.mood, language === 'hi')} / {label(APPETITE, log.appetite, language === 'hi')}</td>
        <td>{label(AGITATION, log.agitation, language === 'hi')}{log.falls?.occurred ? ` · ${T(language, 'Fall', 'गिरना')}` : ''}</td>
      </tr>)}</tbody></table> : <p className="print-empty">{T(language, 'No check-ins in the last 30 days', 'पिछले 30 दिनों में कोई चेक-इन नहीं')}</p>}
      {falls.length > 0 && <p><strong>{T(language, 'Falls:', 'गिरना:')}</strong> {falls.map((log) => {
        const head = log.falls?.incident_details?.head_struck
        return `${formatDate(log.observed_on, language)}${head === true ? ` (${T(language, 'head struck', 'सिर पर चोट')})` : head === false ? ` (${T(language, 'no head strike', 'सिर पर चोट नहीं')})` : ''}`
      }).join(', ')}</p>}
    </section>
    <section className="print-section">
      <h2>{T(language, 'Alerts', 'अलर्ट')}</h2>
      {recentEvents.length ? <table className="print-table"><thead><tr><th>{T(language, 'Date', 'तारीख')}</th><th>{T(language, 'Trigger', 'कारण')}</th><th>{T(language, 'Severity / status', 'गंभीरता / स्थिति')}</th></tr></thead>
        <tbody>{recentEvents.slice(0, 6).map((event) => <tr key={event.escalation_id}>
          <td>{formatDate(event.created_at ? localDay(event.created_at) : null, language)}</td><td>{label(TRIGGERS, event.trigger_type, language === 'hi')}</td>
          <td>{label(SEVERITY, event.severity, language === 'hi')} / {label(ESC_STATUS, event.status, language === 'hi')}</td>
        </tr>)}</tbody>
      </table> : <p className="print-empty">{T(language, 'No alerts in the last 30 days', 'पिछले 30 दिनों में कोई अलर्ट नहीं')}</p>}
    </section>
    {history.length > 0 && <section className="print-section"><h2>{T(language, 'Assessment history', 'आकलन इतिहास')}</h2><AssessmentHistoryTable items={history} language={language} /></section>}
    {plan && <section className="print-section">
      <h2>{T(language, 'Current care plan', 'वर्तमान देखभाल योजना')}: {recorded(plan.title)}</h2>
      <ul className="print-recommendations">{recommendations.slice(0, 3).map((item, index) => <li key={index}>{language === 'hi' ? item.text_hi || item.text_en : item.text_en || item.text_hi}</li>)}</ul>
    </section>}
    <div className="doctor-questions"><strong>{T(language, 'Questions for the doctor', 'डॉक्टर से सवाल')}</strong><span /><span /><span /><span /></div>
    <PrintFooter language={language} />
    {role === 'consultant' && <span className="sr-only">Vaidya patient record print view</span>}
  </article>
}

function PrintHeading({ eyebrow, title, patient, language }) {
  const preferredLanguage = patient.preferred_language === 'hi'
    ? T(language, 'Hindi', 'हिन्दी')
    : patient.preferred_language === 'en' ? T(language, 'English', 'अंग्रेज़ी') : T(language, 'Not recorded', 'दर्ज नहीं')
  return <header className="print-heading">
    <div><small>{eyebrow}</small><h1>{title}</h1></div>
    <div className="print-patient-name">{patient.full_name}<small>{patient.age_years != null ? `${patient.age_years} ${T(language, 'years', 'वर्ष')}` : T(language, 'Age not recorded', 'उम्र दर्ज नहीं')} · {sexText(patient.sex, language)} · {T(language, 'Language', 'भाषा')}: {preferredLanguage}</small></div>
  </header>
}

function PrintFooter({ language }) {
  const today = new Date().toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  return <footer className="print-footer">
    <span>{T(language, `Printed on ${today}. Reprint when medicines change.`, `${today} को प्रिंट किया। दवा बदलने पर फिर प्रिंट करें।`)}</span>
    <strong>iSmritiCare · {T(language, 'Not a medical record or diagnosis', 'चिकित्सकीय रिकॉर्ड या निदान नहीं')}</strong>
  </footer>
}

function Stat({ label: title, value, note }) {
  return <div className="print-stat"><span>{title}</span><strong>{value}</strong><small>{note}</small></div>
}

function AssessmentTable({ items, language }) {
  const names = { adl: T(language, 'ADL', 'ADL'), cognitive: T(language, 'Cognitive', 'संज्ञानात्मक'), prakriti: T(language, 'Prakriti', 'प्रकृति') }
  return <table className="print-table"><thead><tr><th>{T(language, 'Assessment', 'आकलन')}</th><th>{T(language, 'Score / result', 'स्कोर / परिणाम')}</th><th>{T(language, 'Change', 'बदलाव')}</th><th>{T(language, 'Date', 'तारीख')}</th></tr></thead>
    <tbody>{items.map((item) => <tr key={item.assessment_id}>
      <td>{names[item.kind] || item.kind}</td>
      <td>{assessmentResult(item, language)}</td>
      <td>{item.result?.change == null ? '—' : `${item.result.change > 0 ? '+' : ''}${item.result.change}`}</td>
      <td>{formatDate(item.taken_on, language)}</td>
    </tr>)}</tbody>
  </table>
}

function AssessmentHistoryTable({ items, language }) {
  const names = { adl: 'ADL', cognitive: T(language, 'Cognitive', 'संज्ञानात्मक'), prakriti: T(language, 'Prakriti', 'प्रकृति') }
  const grouped = ['adl', 'cognitive', 'prakriti'].map((kind) => {
    const entries = items.filter((item) => item.kind === kind).sort((a, b) => String(b.taken_on || '').localeCompare(String(a.taken_on || '')))
    return entries.length ? { kind, latest: entries[0], previous: entries[1] } : null
  }).filter(Boolean)
  const resultText = (item) => item ? assessmentResult(item, language) : '—'
  return <table className="print-table"><thead><tr>
    <th>{T(language, 'Tool', 'आकलन')}</th><th>{T(language, 'Latest', 'नवीनतम')}</th><th>{T(language, 'Previous', 'पिछला')}</th><th>{T(language, 'Change', 'बदलाव')}</th>
  </tr></thead><tbody>{grouped.map(({ kind, latest, previous }) => <tr key={kind}>
    <td>{names[kind]}</td>
    <td>{resultText(latest)} · {formatDate(latest.taken_on, language)}</td>
    <td>{previous ? `${resultText(previous)} · ${formatDate(previous.taken_on, language)}` : '—'}</td>
    <td>{latest.result?.change == null ? '—' : `${latest.result.change > 0 ? '+' : ''}${latest.result.change}`}</td>
  </tr>)}</tbody></table>
}

function assessmentResult(item, language) {
  if (item.kind === 'prakriti') {
    const dominant = item.result?.dominant || []
    return dominant.length
      ? dominant.map((key) => DOSHAS.find((dosha) => dosha.key === key)?.[language === 'hi' ? 'hi' : 'en'] || key).join(' / ')
      : T(language, 'Balanced constitution', 'संतुलित प्रकृति')
  }
  const bands = item.kind === 'adl' ? ADL_BANDS : item.kind === 'cognitive' ? COG_BANDS : null
  const band = bands?.[item.band]?.[language === 'hi' ? 'hi' : 'en'] || recorded(item.band)
  return `${item.score ?? '—'} / ${item.max_score ?? '—'} · ${band}`
}

function listText(items, language) {
  return items?.length ? items.join(', ') : T(language, 'Not recorded', 'दर्ज नहीं')
}

/* Caseload report for a Vaidya: every assigned patient on one page, most urgent first. */
export function CaseloadReport({ me, list, dashboard, language, setLanguage, onBack }) {
  const rows = useMemo(() => caseloadRows(list), [list])
  const count = (key) => rows.reduce((sum, row) => sum + (row[key] || 0), 0)
  const quietCount = rows.filter((row) => row.quiet == null || row.quiet > 3).length
  const langName = (code) => code === 'hi' ? T(language, 'Hindi', 'हिन्दी') : T(language, 'English', 'अंग्रेज़ी')
  return <PrintShell title={T(language, 'Caseload report', 'मरीज़ों की सूची रिपोर्ट')} language={language}
    languageOptions={[['en', 'English'], ['hi', 'हिन्दी']]} onLanguageChange={setLanguage} onBack={onBack} ready={rows.length > 0}>
    <div className="print-pages"><article className="print-page caseload-report">
      <header className="print-heading">
        <div><small>{T(language, 'For the Vaidya · from family check-ins, not a diagnosis', 'वैद्य के लिए · परिवार के चेक-इन से, निदान नहीं')}</small><h1>{T(language, 'Caseload report', 'मरीज़ों की सूची रिपोर्ट')}</h1></div>
        <div className="print-patient-name">{me.full_name || 'Vaidya'}<small>{T(language, `${rows.length} patients · most urgent first`, `${rows.length} मरीज़ · सबसे ज़रूरी पहले`)}</small></div>
      </header>
      <section className="print-section">
        <div className="doctor-metrics">
          <Stat label={T(language, 'Open alerts', 'खुले अलर्ट')} value={count('open_escalations')} note={T(language, 'across all patients', 'सभी मरीज़ों में')} />
          <Stat label={T(language, 'Reports to review', 'देखने को रिपोर्ट')} value={count('unreviewed_reports')} note={T(language, 'lab tests, scans, papers', 'जाँच, स्कैन, कागज़')} />
          <Stat label={T(language, 'Plans to approve', 'स्वीकृति को योजनाएँ')} value={count('pending_plans')} note={dashboard?.open_reviews != null ? T(language, `${dashboard.open_reviews} items in review queue`, `समीक्षा सूची में ${dashboard.open_reviews}`) : ''} />
          <Stat label={T(language, 'Gone quiet', 'चेक-इन बंद')} value={quietCount} note={T(language, 'no check-in for 3+ days', '3+ दिन से चेक-इन नहीं')} />
        </div>
      </section>
      <section className="print-section">
        <h2>{T(language, 'Patients', 'मरीज़')}</h2>
        <table className="print-table caseload-table"><thead><tr>
          <th>{T(language, 'Patient', 'मरीज़')}</th><th>{T(language, 'Last check-in', 'आख़िरी चेक-इन')}</th><th>{T(language, 'Check-ins (7 days)', 'चेक-इन (7 दिन)')}</th><th>{T(language, 'Next step', 'अगला कदम')}</th>
        </tr></thead><tbody>{rows.map((row) => <tr key={row.patient_id} className={row.rank === 0 ? 'caseload-urgent' : ''}>
          <td><strong>{row.full_name}</strong><br /><small>{row.age_years != null ? `${row.age_years} ${T(language, 'yrs', 'वर्ष')} · ` : ''}{langName(row.preferred_language)}</small></td>
          <td>{row.last_log_on ? formatDate(row.last_log_on, language) : T(language, 'None yet', 'अभी नहीं')}</td>
          <td>{row.checkins_7d ?? 0}/7</td>
          <td>{row.actions.length ? row.actions.map((action) => <div key={action[0]}>{actionText(action, language)}</div>) : T(language, 'Routine follow-up', 'सामान्य फ़ॉलो-अप')}</td>
        </tr>)}</tbody></table>
      </section>
      <section className="print-section caseload-notes">
        <h2>{T(language, 'Notes for this week', 'इस सप्ताह के नोट')}</h2><span /><span /><span />
      </section>
      <PrintFooter language={language} />
    </article></div>
  </PrintShell>
}
