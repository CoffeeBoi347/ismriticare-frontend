import { useEffect, useId, useRef, useState } from 'react'

// Each step opens its screen, then highlights the first *visible* element with that data-tour name
// (on phones the language/theme step points at the "More" tab instead of the hidden sidebar footer).
const LANG_STEP = {
  screen: null, target: 'language-theme', title: 'Make the app comfortable', hiTitle: 'ऐप को अपने अनुसार करें',
  body: 'Switch between English and Hindi, or light and dark. On a phone these are under More.',
  hiBody: 'अंग्रेज़ी और हिन्दी, या हल्का और गहरा दृश्य बदलें। फ़ोन पर ये “और” में हैं।',
}

const STEPS = {
  caregiver: [
    { screen: 'overview', target: 'patient-picker', title: 'Choose who you are caring for', hiTitle: 'मरीज़ चुनें', body: 'Switch between the people you care for. Each one has a separate record.', hiBody: 'जिन लोगों की आप देखभाल करते हैं, उनके बीच बदलें। हर किसी का रिकॉर्ड अलग है।' },
    { screen: 'overview', target: 'emergency', title: 'In an emergency', hiTitle: 'आपात स्थिति में', body: 'Call 112 first if life is in danger, then tap “Alert care desk”. The care desk acknowledges within seconds, calls you, coordinates help and posts every update here.', hiBody: 'जान को ख़तरा हो तो पहले 112, फिर “केयर डेस्क को अलर्ट” दबाएँ। केयर डेस्क कुछ ही सेकंड में जवाब देता है, आपको कॉल करता है, मदद का इंतज़ाम करता है और हर अपडेट यहाँ देता है।' },
    { screen: 'overview', target: 'trend-chart', title: 'See changes over time', hiTitle: 'समय के साथ बदलाव देखें', body: 'Sleep, mood and agitation for the last 14 days. If the last week looks worse than the month before, a “slow change” card appears and the Vaidya is told.', hiBody: 'पिछले 14 दिन की नींद, मन और बेचैनी। अगर पिछला हफ़्ता पिछले महीने से बुरा दिखे, तो “धीरे-धीरे बदलाव” कार्ड आता है और वैद्य को सूचना जाती है।' },
    { screen: 'overview', target: 'suraksha', title: 'Suraksha: herb and medicine safety', hiTitle: 'सुरक्षा: जड़ी-बूटी और दवा', body: 'Checks the herbs and medicines in the profile against rules approved by a Vaidya, and warns about risky combinations.', hiBody: 'प्रोफ़ाइल की जड़ी-बूटियों और दवाओं को वैद्य द्वारा स्वीकृत नियमों से जाँचता है और जोखिम वाले मेल पर चेतावनी देता है।' },
    { screen: 'checkin', target: 'voice-checkin', title: 'Speak the check-in in Hindi', hiTitle: 'चेक-इन बोलकर भरें', body: 'Tap the mic and say something like “raat ko 5 ghante soye, thoda bechain the”. The form fills itself; check it and save.', hiBody: 'माइक दबाएँ और बोलें, जैसे “रात को 5 घंटे सोए, थोड़ा बेचैन थे”। फ़ॉर्म अपने-आप भरेगा; जाँचें और सहेजें।' },
    { screen: 'vitals', target: 'vitals-due', title: 'Record vitals', hiTitle: 'वाइटल्स दर्ज करें', body: 'BP lying and standing (a big drop means fall risk), sugar, weight, pulse. It shows what is due today, and worrying readings go to the Vaidya.', hiBody: 'लेटकर और खड़े होकर BP (ज़्यादा गिरावट = गिरने का ख़तरा), शुगर, वज़न, नब्ज़। आज क्या बाकी है, यह दिखता है, और चिंताजनक रीडिंग वैद्य को जाती है।' },
    { screen: 'vitals', target: 'vitals-charts', title: 'Watch the trends', hiTitle: 'रुझान देखें', body: 'One chart per measure. Hover or tap a point for the exact reading; the table below lists every entry.', hiBody: 'हर माप का अलग चार्ट। सटीक रीडिंग के लिए किसी बिंदु पर टैप करें; नीचे की तालिका में हर रीडिंग है।' },
    { screen: 'assessments', target: 'assessment-tools', title: 'Assessments, including mood', hiTitle: 'आकलन, मन की जाँच समेत', body: 'Daily living (ADL), memory, mood (PHQ-9) and Prakriti. Set each to repeat every 15 or 30 days and you get a reminder.', hiBody: 'दैनिक काम (ADL), याददाश्त, मन (PHQ-9) और प्रकृति। हर 15 या 30 दिन दोहराना चुनें, आपको याद दिलाया जाएगा।' },
    { screen: 'assessments', target: 'progress', title: 'Follow progress', hiTitle: 'प्रगति देखें', body: 'Scores over time, with the healthy and worrying ranges shaded and the next due date marked.', hiBody: 'समय के साथ स्कोर, अच्छी और चिंता वाली सीमाएँ रंग से, और अगली तारीख़ चिह्नित।' },
    { screen: 'assessments', target: 'counselling', title: 'Look after yourself too', hiTitle: 'अपना भी ध्यान रखें', body: 'Take the private burnout check, then ask to talk to a verified psychologist or psychiatrist, in Hindi or English.', hiBody: 'निजी बर्नआउट जाँच करें, फिर हिंदी या अंग्रेज़ी में प्रमाणित मनोवैज्ञानिक या मनोचिकित्सक से बात करने को कहें।' },
    { screen: 'location', target: 'location-map', title: 'Live location and safe zone', hiTitle: 'लाइव लोकेशन और सुरक्षित दायरा', body: 'See where their tracker is and draw a safe zone around home. If they leave it, every caregiver gets an email.', hiBody: 'देखें उनका ट्रैकर कहाँ है और घर के आसपास सुरक्षित दायरा बनाएँ। बाहर जाने पर हर देखभालकर्ता को ईमेल जाता है।' },
    { screen: 'location', target: 'tracker-setup', title: 'Set up the tracker once', hiTitle: 'ट्रैकर एक बार सेट करें', body: 'Their own phone (scan the QR, tap Start), the free Traccar Client app, or a GPS watch.', hiBody: 'उनका अपना फ़ोन (QR स्कैन करें, शुरू करें दबाएँ), मुफ़्त Traccar Client ऐप, या GPS घड़ी।' },
    { screen: 'assistant', target: ['assistant-sources', 'assistant-chat'], title: 'Ask the care assistant', hiTitle: 'देखभाल सहायक से पूछें', body: 'Answers come with their sources. If the sources do not support an answer, it says so; red flags go to the Vaidya.', hiBody: 'उत्तर स्रोतों के साथ आते हैं। स्रोतों में उत्तर न हो तो यह साफ़ बताता है; गंभीर संकेत वैद्य को जाते हैं।' },
    { screen: 'investigations', target: 'investigations', title: 'Add medical reports', hiTitle: 'जाँच रिपोर्ट जोड़ें', body: 'Upload old and new lab tests, scans, ECGs, prescriptions or discharge papers as a photo or PDF. Location details are removed from photos, and only your family and the Vaidya can open them.', hiBody: 'पुरानी और नई लैब जाँच, स्कैन, ECG, पर्चे या डिस्चार्ज के कागज़ फ़ोटो या PDF में अपलोड करें। फ़ोटो से लोकेशन की जानकारी हटा दी जाती है, और इन्हें सिर्फ़ आपका परिवार और वैद्य खोल सकते हैं।' },
    { screen: 'reports', target: 'report-tools', title: 'Print what you need', hiTitle: 'ज़रूरी चीज़ें प्रिंट करें', body: 'Weekly report, doctor-visit summary, emergency sheet and a QR “Find me” card for their wallet.', hiBody: 'साप्ताहिक रिपोर्ट, डॉक्टर-सारांश, आपातकालीन पत्र और जेब के लिए QR “मुझे ढूँढें” कार्ड।' },
    LANG_STEP,
  ],
  consultant: [
    { screen: 'reviews', target: 'review-queue', title: 'Start with the review queue', hiTitle: 'समीक्षा कतार से शुरू करें', body: 'Emergencies, unanswered questions, score changes, vitals flags, low mood and slow decline, newest first.', hiBody: 'आपात स्थितियाँ, अनुत्तरित प्रश्न, स्कोर बदलाव, वाइटल्स चेतावनी, उदासी और धीमी गिरावट।' },
    { screen: 'patients', target: 'patient-list', title: 'Open an assigned patient', hiTitle: 'नियुक्त मरीज़ खोलें', body: 'You only see patients assigned to you.', hiBody: 'आपको केवल आपको सौंपे गए मरीज़ दिखते हैं।' },
    { screen: 'record', target: 'record-profile', title: 'Review the patient record', hiTitle: 'मरीज़ का रिकॉर्ड देखें', body: 'Conditions, medicines, allergies and the treating doctor.', hiBody: 'स्थितियाँ, दवाएँ, एलर्जी और इलाज करने वाले डॉक्टर।' },
    { screen: 'record', target: 'escalate-emergency', title: 'Escalate an emergency', hiTitle: 'आपात स्थिति आगे भेजें', body: 'Something serious on a call? Pick Red (act now) or Amber (same day) and a reason. It goes straight to the care desk with the go-file; no approval needed. Stay on the call until the desk joins.', hiBody: 'कॉल पर कुछ गंभीर? लाल (तुरंत) या पीला (आज ही) और कारण चुनें। यह सीधे केयर डेस्क को गो-फ़ाइल के साथ जाता है; किसी स्वीकृति की ज़रूरत नहीं।' },
    { screen: 'record', target: 'record-assessments', title: 'Assessment history and charts', hiTitle: 'आकलन इतिहास और चार्ट', body: 'ADL, memory, mood (PHQ-9) and Prakriti, with the trend for each. You can also record one during a visit.', hiBody: 'ADL, याददाश्त, मन (PHQ-9) और प्रकृति, हर एक के रुझान के साथ। मुलाक़ात में ख़ुद भी दर्ज कर सकते हैं।' },
    { screen: 'record', target: 'record-vitals', title: 'Vitals recorded at home', hiTitle: 'घर पर दर्ज वाइटल्स', body: 'BP lying and standing, sugar, weight and pulse, with flagged readings marked.', hiBody: 'लेटकर और खड़े होकर BP, शुगर, वज़न और नब्ज़, चेतावनी वाली रीडिंग चिह्नित।' },
    { screen: 'record', target: 'record-investigations', title: 'Reports from the family', hiTitle: 'परिवार की भेजी रिपोर्ट', body: 'Lab tests, scans, ECGs, prescriptions and discharge papers, as photos or PDFs. New ones are marked; open one, then mark it reviewed with a note the family can read.', hiBody: 'लैब जाँच, स्कैन, ECG, पर्चे और डिस्चार्ज के कागज़, फ़ोटो या PDF में। नई रिपोर्ट चिह्नित हैं; खोलें, फिर परिवार के लिए नोट के साथ देखी हुई चिह्नित करें।' },
    { screen: 'plans', target: 'care-plan-approval', title: 'Approve care plans', hiTitle: 'देखभाल योजना स्वीकृत करें', body: 'Families only ever see the approved plan. Review proposed plans here, approve them or send them back with a reason.', hiBody: 'परिवार को सिर्फ़ स्वीकृत योजना दिखती है। प्रस्तावित योजनाएँ यहाँ देखें, स्वीकृत करें या कारण के साथ लौटाएँ।' },
    { screen: 'plans', target: 'new-plan', title: 'Build a plan from the clinic protocol', hiTitle: 'क्लिनिक प्रोटोकॉल से योजना बनाएँ', body: 'Tap New plan, then “Add from protocol”: core Medhya herbs with stock, a swap when one is out, and add-ons by what they are for. You write the dose and timing. AyurParam can draft diet and routine, never medicines. Suraksha checks every item before you submit.', hiBody: 'नई योजना, फिर “प्रोटोकॉल से जोड़ें” दबाएँ: स्टॉक के साथ मुख्य मेध्य औषधियाँ, कोई न हो तो विकल्प, और ज़रूरत के अनुसार अतिरिक्त औषधियाँ। मात्रा और समय आप लिखें। AyurParam आहार और दिनचर्या का मसौदा बना सकता है, दवा नहीं। जमा करने से पहले सुरक्षा हर औषधि जाँचती है।' },
    { screen: 'suraksha', target: 'suraksha-rules', title: 'Sign off Suraksha rules', hiTitle: 'सुरक्षा नियम स्वीकृत करें', body: 'Families only see herb and medicine warnings that a Vaidya has approved. Check each rule and its sources here.', hiBody: 'परिवारों को सिर्फ़ वैद्य द्वारा स्वीकृत जड़ी-बूटी और दवा चेतावनियाँ दिखती हैं। यहाँ हर नियम और उसके स्रोत जाँचें।' },
    { screen: 'record', target: 'doctor-summary', title: 'Prepare for a visit', hiTitle: 'मुलाक़ात की तैयारी करें', body: 'Print a one-page doctor-visit summary.', hiBody: 'एक पेज का डॉक्टर-मुलाक़ात सारांश प्रिंट करें।' },
    { screen: 'reports', target: 'vaidya-reports', title: 'Your caseload on one page', hiTitle: 'सभी मरीज़ एक पेज पर', body: 'Every patient, most urgent first: open alerts, new reports to review, plans to approve and families who have gone quiet. Print it before clinic.', hiBody: 'सभी मरीज़, सबसे ज़रूरी पहले: खुले अलर्ट, देखने को नई रिपोर्ट, स्वीकृति को योजनाएँ और जिन परिवारों ने चेक-इन बंद किया। क्लिनिक से पहले प्रिंट करें।' },
    LANG_STEP,
  ],
  admin: [
    { screen: 'overview', target: 'admin-overview', title: 'Check system health', hiTitle: 'सिस्टम की स्थिति देखें', body: 'Safety, verification, counselling and service status at a glance.', hiBody: 'सुरक्षा, सत्यापन, काउंसलिंग और सेवा की स्थिति एक नज़र में।' },
    { screen: 'desk', target: 'emergency-desk', title: 'Run the emergency desk', hiTitle: 'आपात डेस्क चलाएँ', body: 'Each incident has timed steps: acknowledge in 30 s, call the family, arrange help, hand over. Late steps turn red and the supervisor is paged. The family sees each update in Hindi or English. The family always calls 112 first.', hiBody: 'हर घटना के समयबद्ध चरण: 30 सेकंड में स्वीकार, परिवार को कॉल, मदद का इंतज़ाम, हैंडओवर। देर होने पर चरण लाल और सुपरवाइज़र को सूचना। परिवार को हर अपडेट दिखता है। परिवार हमेशा पहले 112 पर कॉल करता है।' },
    { screen: 'verify', target: 'admin-verification', title: 'Verify professionals', hiTitle: 'पेशेवरों का सत्यापन', body: 'Vaidyas (NCISM or state board) and psychologists or psychiatrists (RCI or medical council). Check each against the register before approving.', hiBody: 'वैद्य (NCISM या राज्य बोर्ड) और मनोवैज्ञानिक या मनोचिकित्सक (RCI या मेडिकल काउंसिल)। स्वीकृति से पहले रजिस्टर में जाँचें।' },
    { screen: 'counselling', target: 'admin-counselling', title: 'Match caregivers with counsellors', hiTitle: 'देखभालकर्ताओं को काउंसलर से जोड़ें', body: 'Requests with high burnout are marked. Pick a counsellor who speaks their language.', hiBody: 'ज़्यादा बर्नआउट वाले अनुरोध चिह्नित हैं। उनकी भाषा बोलने वाला काउंसलर चुनें।' },
    { screen: 'safety', target: 'admin-safety', title: 'Monitor safety events', hiTitle: 'सुरक्षा घटनाएँ देखें', body: 'Open emergencies first. Patients with no Vaidya need you, because nobody else was told.', hiBody: 'पहले खुली आपात स्थितियाँ। बिना वैद्य वाले मरीज़ों पर ध्यान दें, क्योंकि किसी और को सूचना नहीं गई।' },
    { screen: 'users', target: 'admin-users', title: 'Manage access carefully', hiTitle: 'पहुँच सावधानी से प्रबंधित करें', body: 'Check roles and access. New professionals should come through verification.', hiBody: 'भूमिकाएँ और पहुँच जाँचें। नए पेशेवर सत्यापन से आने चाहिए।' },
    { screen: 'audit', target: 'admin-audit', title: 'Trace important actions', hiTitle: 'महत्वपूर्ण कार्यों का रिकॉर्ड देखें', body: 'Sign-ins, decisions and changes are all logged.', hiBody: 'साइन-इन, निर्णय और बदलाव सब दर्ज होते हैं।' },
    LANG_STEP,
  ],
  counsellor: [
    { screen: 'sessions', target: 'counsellor-sessions', title: 'Caregivers matched with you', hiTitle: 'आपसे जुड़े देखभालकर्ता', body: 'Each card shows what the caregiver chose to share: their words, contact, preferred time and burnout score. You never see patient records.', hiBody: 'हर कार्ड में वही है जो देखभालकर्ता ने साझा किया: उनकी बात, संपर्क, पसंद का समय और बर्नआउट स्कोर। मरीज़ का रिकॉर्ड नहीं दिखता।' },
    { screen: 'sessions', target: 'counsellor-sessions', title: 'Book and close sessions', hiTitle: 'सत्र तय करें और पूरा करें', body: 'Pick a time to book it, keep private notes only you can read, and mark it completed afterwards.', hiBody: 'समय चुनकर सत्र तय करें, सिर्फ़ आपके लिए निजी नोट्स रखें, और बाद में पूरा चिह्नित करें।' },
    LANG_STEP,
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
  const direction = useRef(1)
  const [skipped, setSkipped] = useState(0)
  const activeRef = useRef(active)
  const rectRef = useRef(null)
  const settled = useRef(null) // a screen already waited on: its other missing steps go quickly
  const isHindi = language === 'hi'
  const t = (en, hi) => isHindi ? hi : en

  useEffect(() => { onCloseRef.current = onClose }, [onClose])
  useEffect(() => { activeRef.current = active }, [active])
  const shown = rect && rect.index === index ? rect : null // a highlight from the previous step never carries over
  useEffect(() => { rectRef.current = shown }, [shown])

  /* A step whose part of the app isn't there (no patient yet, a screen this account can't open) is skipped
     instead of leaving the person stuck on an empty highlight. A screen that is open but still loading gets longer. */
  useEffect(() => {
    const check = (wait) => window.setTimeout(() => {
      if (rectRef.current) return
      const onScreen = !step.screen || activeRef.current === step.screen || (step.screen === 'record' && activeRef.current === 'print-summary')
      const patience = settled.current === step.screen ? 600 : 3500
      if (wait < 1000 && patience > 600) return
      if (onScreen && wait < patience) return
      const next = index + direction.current
      if (next < 0 || next >= steps.length) return
      if (onScreen) settled.current = step.screen
      setSkipped((n) => n + 1)
      setIndex(next)
    }, wait)
    const fast = check(650)
    const quick = check(1200)
    const slow = check(3500)
    return () => { window.clearTimeout(fast); window.clearTimeout(quick); window.clearTimeout(slow) }
  }, [index, step, steps.length])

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
    if (step.screen && active !== step.screen && !(step.screen === 'record' && active === 'print-summary')) {
      setActive(step.screen)
      return undefined
    }
    let frame
    let retry
    let didScroll = false
    const locate = () => {
      const names = Array.isArray(step.target) ? step.target : [step.target]
      const target = names.flatMap((n) => [...document.querySelectorAll(`[data-tour="${n}"]`)])
        .find((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 })
      if (!target) {
        setRect(null)
        return
      }
      if (!didScroll) {
        const tall = target.getBoundingClientRect().height > window.innerHeight * 0.6
        target.scrollIntoView({ behavior: 'smooth', block: tall ? 'start' : 'center', inline: 'nearest' })
        didScroll = true
      }
      const bounds = target.getBoundingClientRect()
      setRect({ index, x: bounds.left, y: bounds.top, width: bounds.width, height: bounds.height })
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
  }, [active, setActive, step, index])

  const advance = (amount) => {
    direction.current = amount
    settled.current = null
    setSkipped(0)
    const next = index + amount
    if (next < 0) return
    if (next >= steps.length) onClose()
    else setIndex(next)
  }
  const popupWidth = Math.min(420, window.innerWidth - 24)
  const left = shown ? Math.max(12, Math.min(window.innerWidth - popupWidth - 12, shown.x + shown.width / 2 - popupWidth / 2)) : 12
  const popupHeight = 210
  const below = shown && shown.y + shown.height + popupHeight + 20 < window.innerHeight
  const above = shown && shown.y - popupHeight - 16 >= 12
  const rawTop = !shown ? window.innerHeight - popupHeight - 16
    : below ? shown.y + shown.height + 16
      : above ? shown.y - popupHeight - 16
        : window.innerHeight - popupHeight - 16 // tall target: dock the card at the bottom of the screen
  // always keep the card on screen, even while the page is still scrolling to the target
  const top = Math.max(12, Math.min(rawTop, window.innerHeight - popupHeight - 12))

  return <div className="guided-tour" role="presentation">
    <svg className="guided-tour-backdrop" aria-hidden="true">
      <defs><mask id={`tour-mask-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><rect width="100%" height="100%" fill="white" />{shown && <rect x={Math.max(0, shown.x - 8)} y={Math.max(0, shown.y - 8)} width={shown.width + 16} height={shown.height + 16} rx="12" fill="black" />}</mask></defs>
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
      {skipped > 0 && <p className="guided-tour-skipped">{t(`Skipped ${skipped} step${skipped === 1 ? '' : 's'} that need a patient or data this account doesn't have yet.`, `${skipped} चरण छोड़े गए, जिनके लिए मरीज़ या ऐसी जानकारी चाहिए जो इस खाते में अभी नहीं है।`)}</p>}
      {!shown && (index === steps.length - 1
        ? <p className="guided-tour-note">{t('This section is not available in the current view.', 'यह भाग वर्तमान दृश्य में उपलब्ध नहीं है।')}</p>
        : <p className="guided-tour-skipped">{t('Looking for this section… steps that need data this account doesn’t have are skipped.', 'यह भाग खोजा जा रहा है… जिन चरणों के लिए इस खाते में जानकारी नहीं है, वे छोड़ दिए जाते हैं।')}</p>)}
      <div className="guided-tour-actions">
        <button type="button" className="guided-tour-skip" onClick={onClose}>{t('Skip tour', 'टूर छोड़ें')}</button>
        {index > 0 && <button type="button" className="secondary-btn" onClick={() => advance(-1)}>{t('Back', 'वापस')}</button>}
        <button type="button" className="primary-btn" ref={nextRef} onClick={() => advance(1)}>{index === steps.length - 1 ? t('Finish', 'समाप्त') : t('Next', 'आगे')}</button>
      </div>
    </section>
  </div>
}
