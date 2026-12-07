import { useEffect, useId, useRef, useState } from 'react'

const STEPS = {
  caregiver: [
    { screen: 'overview', target: 'patient-picker', title: 'Choose a patient', hiTitle: 'मरीज़ चुनें', body: 'Switch between the people you care for. Their records stay separate.', hiBody: 'जिन लोगों की आप देखभाल करते हैं, उनके बीच बदलें। सभी के रिकॉर्ड अलग रहते हैं।' },
    { screen: 'overview', target: 'trend-chart', title: 'Notice changes over time', hiTitle: 'समय के साथ बदलाव देखें', body: 'The trend shows recorded sleep, mood, agitation, and alerts. Missing days are not treated as zero.', hiBody: 'रुझान में दर्ज नींद, मनोदशा, बेचैनी और अलर्ट देखें। जिन दिनों का डेटा नहीं है, उन्हें शून्य नहीं माना जाता।' },
    { screen: 'checkin', target: 'checkin-form', title: 'Record a daily check-in', hiTitle: 'दैनिक चेक-इन दर्ज करें', body: 'A quick check-in helps the family and Vaidya see changes early.', hiBody: 'छोटा चेक-इन परिवार और वैद्य को बदलाव जल्दी देखने में मदद करता है।' },
    { screen: 'assistant', target: 'assistant-sources', title: 'Ask the care assistant', hiTitle: 'देखभाल सहायक से पूछें', body: 'Answers are source-grounded. Red flags go to the Vaidya, not the AI.', hiBody: 'उत्तर प्रमाणित स्रोतों पर आधारित होते हैं। गंभीर संकेत AI के बजाय वैद्य को भेजे जाते हैं।' },
    { screen: 'assessments', target: 'assessment-tools', title: 'Use structured assessments', hiTitle: 'आकलन का उपयोग करें', body: 'Record daily living, memory, or Prakriti assessments and follow changes.', hiBody: 'दैनिक काम, याददाश्त या प्रकृति का आकलन दर्ज करें और बदलाव देखें।' },
    { screen: 'reports', target: 'report-tools', title: 'Print useful care summaries', hiTitle: 'देखभाल सारांश प्रिंट करें', body: 'Create a weekly report, doctor-visit summary, emergency sheet, or QR contact card.', hiBody: 'साप्ताहिक रिपोर्ट, डॉक्टर-सारांश, आपातकालीन पत्र या QR संपर्क कार्ड बनाएँ।' },
    { screen: 'overview', target: 'language-theme', title: 'Make the app comfortable', hiTitle: 'ऐप को अपने अनुसार करें', body: 'Switch English or Hindi and choose a light or dark display.', hiBody: 'अंग्रेज़ी या हिन्दी चुनें और हल्का या गहरा दृश्य सेट करें।' },
  ],
  consultant: [
    { screen: 'reviews', target: 'review-queue', title: 'Start with the review queue', hiTitle: 'समीक्षा कतार से शुरू करें', body: 'Review escalations, unanswered questions, and concerning assessment changes.', hiBody: 'एस्केलेशन, अनुत्तरित प्रश्न और चिंताजनक आकलन बदलाव देखें।' },
    { screen: 'patients', target: 'patient-list', title: 'Open an assigned patient', hiTitle: 'नियुक्त मरीज़ खोलें', body: 'Patient records bring recent observations and care-team context together.', hiBody: 'मरीज़ के रिकॉर्ड में हाल के अवलोकन और देखभाल टीम की जानकारी एक साथ मिलती है।' },
    { screen: 'record', target: 'record-profile', title: 'Review the patient record', hiTitle: 'मरीज़ का रिकॉर्ड देखें', body: 'Check the recorded conditions, medicines, allergies, and treating clinician.', hiBody: 'दर्ज स्थितियाँ, दवाएँ, एलर्जी और उपचार करने वाले चिकित्सक देखें।' },
    { screen: 'record', target: 'record-assessments', title: 'Review assessment history', hiTitle: 'आकलन इतिहास देखें', body: 'Compare the latest ADL, cognitive, and Prakriti assessments with previous results.', hiBody: 'नवीनतम ADL, संज्ञानात्मक और प्रकृति आकलन की तुलना पिछले परिणामों से करें।' },
    { screen: 'plans', target: 'care-plan-approval', title: 'Review care plans', hiTitle: 'देखभाल योजनाएँ देखें', body: 'Approve or decline a proposed plan before it is shared with the family.', hiBody: 'परिवार से साझा करने से पहले प्रस्तावित योजना स्वीकृत या अस्वीकार करें।' },
    { screen: 'record', target: 'doctor-summary', title: 'Prepare for a visit', hiTitle: 'मुलाक़ात की तैयारी करें', body: 'Print a concise doctor-visit summary from the patient record.', hiBody: 'मरीज़ के रिकॉर्ड से डॉक्टर-मुलाक़ात का संक्षिप्त सारांश प्रिंट करें।' },
    { screen: 'overview', target: 'language-theme', title: 'Set your display preferences', hiTitle: 'दृश्य प्राथमिकताएँ चुनें', body: 'Choose English or Hindi and switch light or dark mode.', hiBody: 'अंग्रेज़ी या हिन्दी चुनें और हल्का या गहरा मोड बदलें।' },
  ],
  admin: [
    { screen: 'verify', target: 'admin-verification', title: 'Verify Vaidya applications', hiTitle: 'वैद्य आवेदन सत्यापित करें', body: 'Check each application against the relevant council register.', hiBody: 'हर आवेदन को संबंधित परिषद के रजिस्टर में जाँचें।' },
    { screen: 'safety', target: 'admin-safety', title: 'Monitor safety events', hiTitle: 'सुरक्षा घटनाएँ देखें', body: 'Review open events and prioritize emergencies first.', hiBody: 'खुली घटनाओं की समीक्षा करें और आपात स्थितियों को प्राथमिकता दें।' },
    { screen: 'users', target: 'admin-users', title: 'Manage access carefully', hiTitle: 'पहुँच सावधानी से प्रबंधित करें', body: 'Check roles and access; new Vaidyas should use the verification flow.', hiBody: 'भूमिकाएँ और पहुँच जाँचें; नए वैद्यों को सत्यापन प्रक्रिया से आना चाहिए।' },
    { screen: 'audit', target: 'admin-audit', title: 'Trace important actions', hiTitle: 'महत्वपूर्ण कार्यों का रिकॉर्ड देखें', body: 'The audit log records sign-ins, decisions, and changes.', hiBody: 'ऑडिट लॉग में साइन-इन, निर्णय और बदलाव दर्ज होते हैं।' },
    { screen: 'overview', target: 'admin-overview', title: 'Check system health', hiTitle: 'सिस्टम की स्थिति देखें', body: 'The overview summarizes safety, verification, and service status.', hiBody: 'सारांश में सुरक्षा, सत्यापन और सेवा की स्थिति दिखती है।' },
    { screen: 'safety', target: 'admin-safety-summary', title: 'Follow up on safety', hiTitle: 'सुरक्षा पर आगे कार्रवाई करें', body: 'Unassigned events need attention because nobody else was notified.', hiBody: 'बिना वैद्य वाली घटनाओं पर ध्यान दें, क्योंकि किसी और को सूचना नहीं गई।' },
    { screen: 'overview', target: 'language-theme', title: 'Set your display preferences', hiTitle: 'दृश्य प्राथमिकताएँ चुनें', body: 'Choose English or Hindi and switch light or dark mode.', hiBody: 'अंग्रेज़ी या हिन्दी चुनें और हल्का या गहरा मोड बदलें।' },
  ],
}

export function GuidedTour({ role, active, setActive, language, onClose }) {
  const steps = STEPS[role] || STEPS.caregiver
  const [index, setIndex] = useState(0)
  const [rect, setRect] = useState(null)
  const id = useId().replace(/:/g, '')
  const nextRef = useRef(null)
  const previousFocus = useRef(null)
  const onCloseRef = useRef(onClose)
  const step = steps[index]
  const isHindi = language === 'hi'
  const t = (en, hi) => isHindi ? hi : en

  useEffect(() => { onCloseRef.current = onClose }, [onClose])

  useEffect(() => {
    previousFocus.current = document.activeElement
    nextRef.current?.focus()
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('keydown', closeOnEscape)
      previousFocus.current?.focus?.()
    }
  }, [])

  useEffect(() => {
    if (step.screen && active !== step.screen) {
      setActive(step.screen)
      return undefined
    }
    let frame
    let retry
    let didScroll = false
    const locate = () => {
      const target = document.querySelector(`[data-tour="${step.target}"]`)
      if (!target) {
        setRect(null)
        return
      }
      if (!didScroll) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
        didScroll = true
      }
      const bounds = target.getBoundingClientRect()
      setRect({ x: bounds.left, y: bounds.top, width: bounds.width, height: bounds.height })
    }
    frame = window.requestAnimationFrame(locate)
    retry = window.setInterval(locate, 500)
    window.addEventListener('resize', locate)
    window.addEventListener('scroll', locate, true)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearInterval(retry)
      window.removeEventListener('resize', locate)
      window.removeEventListener('scroll', locate, true)
    }
  }, [active, setActive, step])

  const advance = (amount) => {
    const next = index + amount
    if (next < 0) return
    if (next >= steps.length) onClose()
    else setIndex(next)
  }
  const popupWidth = Math.min(420, window.innerWidth - 24)
  const left = rect ? Math.max(12, Math.min(window.innerWidth - popupWidth - 12, rect.x + rect.width / 2 - popupWidth / 2)) : 12
  const popupHeight = 210
  const top = rect && rect.y + rect.height + popupHeight + 20 < window.innerHeight
    ? rect.y + rect.height + 16
    : rect ? Math.max(12, rect.y - popupHeight - 16) : Math.max(12, window.innerHeight - popupHeight - 16)

  return <div className="guided-tour" role="presentation">
    <svg className="guided-tour-backdrop" aria-hidden="true">
      <defs><mask id={`tour-mask-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><rect width="100%" height="100%" fill="white" />{rect && <rect x={Math.max(0, rect.x - 8)} y={Math.max(0, rect.y - 8)} width={rect.width + 16} height={rect.height + 16} rx="12" fill="black" />}</mask></defs>
      <rect width="100%" height="100%" fill="rgba(5, 23, 18, .66)" mask={`url(#tour-mask-${id})`} />
    </svg>
    <section
      className="guided-tour-card"
      style={{ left, top, width: popupWidth }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`tour-title-${id}`}
      aria-describedby={`tour-body-${id}`}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        const buttons = [...event.currentTarget.querySelectorAll('button:not(:disabled)')]
        const first = buttons[0]
        const last = buttons[buttons.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }}
    >
      <div className="guided-tour-progress"><span>{t(`Step ${index + 1} of ${steps.length}`, `चरण ${index + 1} / ${steps.length}`)}</span><button type="button" onClick={onClose} aria-label={t('Close tour', 'टूर बंद करें')}>×</button></div>
      <h2 id={`tour-title-${id}`}>{isHindi ? step.hiTitle : step.title}</h2>
      <p id={`tour-body-${id}`} aria-live="polite">{isHindi ? step.hiBody : step.body}</p>
      {!rect && <p className="guided-tour-note">{t('This section is not available in the current view.', 'यह भाग वर्तमान दृश्य में उपलब्ध नहीं है।')}</p>}
      <div className="guided-tour-actions">
        <button type="button" className="guided-tour-skip" onClick={onClose}>{t('Skip tour', 'टूर छोड़ें')}</button>
        {index > 0 && <button type="button" className="secondary-btn" onClick={() => advance(-1)}>{t('Back', 'वापस')}</button>}
        <button type="button" className="primary-btn" ref={nextRef} onClick={() => advance(1)}>{index === steps.length - 1 ? t('Finish', 'समाप्त') : t('Next', 'आगे')}</button>
      </div>
    </section>
  </div>
}
