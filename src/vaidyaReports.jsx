import { useState } from 'react'
import PrintWorkspace, { CaseloadReport } from './print'
import { actionText, caseloadRows } from './caseload'
import { Empty, Icon, PatientSelector, Pill, WorkspaceHeader } from './ui'

const T = (hi, en, hindi) => hi ? hindi : en

/* Reports for a Vaidya: the whole caseload on one page, plus the per-patient sheets families already print. */
export default function VaidyaReports({ me, header, list, dashboard, selectedId, setPatientId, language, setLanguage }) {
  const hi = language === 'hi'
  const [open, setOpen] = useState(null)
  if (open === 'caseload') return <CaseloadReport me={me} list={list} dashboard={dashboard.data} language={language} setLanguage={setLanguage} onBack={() => setOpen(null)} />
  if (open && selectedId) return <PrintWorkspace type={open} patientId={selectedId} me={me} hi={hi} role="consultant" onBack={() => setOpen(null)} />

  const title = T(hi, 'Reports', 'रिपोर्ट')
  if (!list.length) return <><WorkspaceHeader title={title} subtitle={T(hi, 'Printable summaries for your patients', 'आपके मरीज़ों के प्रिंट होने वाले सारांश')} {...header} />
    <Empty>{T(hi, 'Reports appear once a caregiver assigns you a patient.', 'जब कोई देखभालकर्ता आपको मरीज़ सौंपेगा, तब रिपोर्ट दिखेंगी।')}</Empty></>

  const top = caseloadRows(list).filter((row) => row.actions.length).slice(0, 3)
  const card = (type, name, sub, icon = 'report') => <article className="report-card" key={type}>
    <div className="report-icon"><Icon name={icon} /></div>
    <span className="report-status">{T(hi, 'Ready to print', 'प्रिंट के लिए तैयार')}</span><h3>{name}</h3><p>{sub}</p>
    <button onClick={() => setOpen(type)}>{T(hi, 'Open print view', 'प्रिंट दृश्य खोलें')} <Icon name="arrow" size={16} /></button>
  </article>

  return <>
    <WorkspaceHeader title={title} subtitle={T(hi, `Printable summaries for your ${list.length} patients`, `आपके ${list.length} मरीज़ों के प्रिंट होने वाले सारांश`)} {...header} />
    <section className="panel vr-caseload" data-tour="vaidya-reports">
      <div className="vr-head">
        <div><h2>{T(hi, 'Your caseload', 'आपके मरीज़')}</h2><p className="muted">{T(hi, 'Every patient on one page, most urgent first. Print it before clinic or a round of family calls.', 'सभी मरीज़ एक पेज पर, सबसे ज़रूरी पहले। क्लिनिक या परिवारों को फ़ोन करने से पहले प्रिंट करें।')}</p></div>
        <button className="primary-btn" onClick={() => setOpen('caseload')}><Icon name="report" size={17} /> {T(hi, 'Caseload report', 'मरीज़ों की सूची रिपोर्ट')}</button>
      </div>
      {top.length > 0 && <ul className="vr-top">{top.map((row) => <li key={row.patient_id}>
        <strong>{row.full_name}</strong>
        <span>{actionText(row.actions[0], language)}</span>
        {row.rank === 0 && <Pill tone="red">{T(hi, 'Alert', 'अलर्ट')}</Pill>}
      </li>)}</ul>}
    </section>
    <h2 className="vr-sub">{T(hi, 'For one patient', 'एक मरीज़ के लिए')}</h2>
    <PatientSelector patients={list} selectedPatientId={selectedId} setSelectedPatientId={setPatientId} hi={hi} label={T(hi, 'Reports for', 'रिपोर्ट के लिए मरीज़')} />
    <div className="report-grid">
      {card('doctor', T(hi, 'Visit summary', 'मुलाक़ात का सारांश'), T(hi, 'One page: medicines, 30 days of check-ins, alerts, assessments and the current plan', 'एक पेज: दवाएँ, 30 दिन के चेक-इन, अलर्ट, आकलन और वर्तमान योजना'))}
      {card('weekly', T(hi, 'Weekly care report', 'साप्ताहिक देखभाल रिपोर्ट'), T(hi, 'This week against last week, in the family’s language', 'यह सप्ताह बनाम पिछला सप्ताह, परिवार की भाषा में'))}
    </div>
  </>
}
