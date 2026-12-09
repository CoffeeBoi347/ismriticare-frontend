import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { api, errorText } from './api'
import { NotificationContext, ThemeContext, useLoad } from './hooks'
import { Icon, Loading, LogoMark, ThemeButton } from './ui'
import CaregiverApp from './caregiver'
import AdminApp from './admin'
import { AuthPage, ResetPasswordPage, VerificationScreen } from './auth'
import ConsultantApp from './consultant'
import CounsellorApp from './counselling'
import { TrackerPage } from './location'
import './App.css'
import './live.css'
import './theme.css'

const copy = {
  en: {
    nav: ['Home', 'Features', 'For Families', 'For Vaidyas', 'How it works'],
    login: 'Sign in', demo: 'Explore platform',
    tagline: 'Ayurveda-grounded care for families and their elders',
    heroTitle: 'Care that remembers.',
    heroAccent: 'Support that understands.',
    heroText: 'A calm, trusted companion for families caring for their elders — with daily monitoring, source-grounded guidance and Vaidya oversight.',
    start: 'Start caregiving', learn: 'See how it works', featuresTitle: 'One place for everyday care',
    featuresText: 'Simple tools that turn small observations into useful, reviewable care insights.',
    features: [
      ['Daily check-ins', 'Track sleep, appetite, mood, activity and concerns in under two minutes.', 'check'],
      ['Verified guidance', 'Answers cite approved Ayurvedic and geriatric sources, with safe abstention.', 'shield'],
      ['Vaidya connection', 'Share trends and receive care plans reviewed by a consultant.', 'chat'],
      ['Care reports', 'Create clear bilingual summaries for families and practitioners.', 'report'],
    ],
    audienceTitle: 'Built around every role',
    audienceText: 'iSmritiCare keeps patients, families and practitioners aligned without replacing professional care.',
    audience: [
      ['Caregiver', 'Notice changes, complete daily logs and ask safe questions.', 'user'],
      ['Patient', 'Understand routines and receive family-supported daily care.', 'heart'],
      ['Vaidya', 'Review observations, monitor trends and approve care plans.', 'shield'],
    ],
    processTitle: 'A safer rhythm of care',
    process: [
      ['Observe', 'Caregivers record daily changes'],
      ['Understand', 'AI verifies guidance against approved sources'],
      ['Review', 'Vaidya supervises plans and escalations'],
      ['Improve', 'Families receive clear reports and follow-ups'],
    ],
    footerTitle: 'Traditional wisdom. Modern reassurance.',
  },
  hi: {
    nav: ['होम', 'विशेषताएँ', 'परिवारों के लिए', 'वैद्य के लिए', 'कैसे काम करता है'],
    login: 'साइन इन', demo: 'प्लेटफ़ॉर्म देखें',
    tagline: 'परिवारों और बुज़ुर्गों के लिए आयुर्वेद-आधारित देखभाल',
    heroTitle: 'देखभाल जो याद रखे।',
    heroAccent: 'सहयोग जो समझे।',
    heroText: 'बुज़ुर्गों की देखभाल करने वाले परिवारों के लिए शांत और भरोसेमंद साथी — दैनिक निगरानी, प्रमाणित मार्गदर्शन और वैद्य की देखरेख के साथ।',
    start: 'देखभाल शुरू करें', learn: 'कैसे काम करता है', featuresTitle: 'रोज़ाना देखभाल की एक जगह',
    featuresText: 'सरल उपकरण जो छोटी बातों को उपयोगी और समीक्षा योग्य देखभाल संकेतों में बदलते हैं।',
    features: [
      ['दैनिक चेक-इन', 'नींद, भूख, मनोदशा, गतिविधि और चिंताओं को दो मिनट में दर्ज करें।', 'check'],
      ['सत्यापित मार्गदर्शन', 'स्वीकृत आयुर्वेदिक और जेरियाट्रिक स्रोतों के आधार पर सुरक्षित उत्तर।', 'shield'],
      ['वैद्य से जुड़ाव', 'रुझान साझा करें और सलाहकार द्वारा समीक्षा की गई योजनाएँ पाएँ।', 'chat'],
      ['देखभाल रिपोर्ट', 'परिवारों और चिकित्सकों के लिए स्पष्ट द्विभाषी सारांश।', 'report'],
    ],
    audienceTitle: 'हर भूमिका के लिए',
    audienceText: 'iSmritiCare पेशेवर देखभाल की जगह लेने के बजाय मरीज़, परिवार और विशेषज्ञों को जोड़ता है।',
    audience: [
      ['देखभालकर्ता', 'बदलाव नोट करें, दैनिक लॉग भरें और सुरक्षित प्रश्न पूछें।', 'user'],
      ['मरीज़', 'दिनचर्या समझें और परिवार के सहयोग से दैनिक देखभाल पाएँ।', 'heart'],
      ['वैद्य', 'निगरानी देखें, रुझान समझें और देखभाल योजनाएँ स्वीकार करें।', 'shield'],
    ],
    processTitle: 'देखभाल की सुरक्षित लय',
    process: [
      ['देखें', 'देखभालकर्ता दैनिक बदलाव दर्ज करें'],
      ['समझें', 'AI स्वीकृत स्रोतों से मार्गदर्शन सत्यापित करे'],
      ['समीक्षा', 'वैद्य योजनाएँ और संकट संकेत देखे'],
      ['सुधार', 'परिवार को स्पष्ट रिपोर्ट और अगला कदम मिले'],
    ],
    footerTitle: 'पारंपरिक ज्ञान। आधुनिक भरोसा।',
  },
}

function App() {
  const [language, setLanguage] = useState('en')
  const [view, setView] = useState('home') // home | login | reset | workspace
  const [caregiverMode, setCaregiverMode] = useState(false) // pending Vaidya chose to use caregiver features
  const [mobileMenu, setMobileMenu] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem('ismriti-theme') || 'light')
  const [session, setSession] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [savedLanguage, setSavedLanguage] = useState(null)
  const [readIds, setReadIds] = useState(() => new Set())
  const t = copy[language]
  const toggleTheme = () => setTheme((current) => current === 'light' ? 'dark' : 'light')

  // The backend decides the role; the frontend never trusts a role it picked itself.
  const me = useLoad(() => api.me().then((profile) => {
    if (profile?.preferred_language) setLanguage(profile.preferred_language)
    return profile
  }), session?.user?.id ?? null)

  const goToWorkspace = () => {
    setView(session ? 'workspace' : 'login')
    setMobileMenu(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('ismriti-theme', theme)
  }, [theme])

  useEffect(() => {
    if (!supabase) return undefined
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession || null)
      // Arriving from a password-reset link: Supabase signs the user in for recovery only.
      if (event === 'PASSWORD_RECOVERY') {
        setView('reset')
        window.history.replaceState(null, '', window.location.pathname)
        return
      }
      // Arriving from an email link (confirmation or sign-in link): go straight into the app.
      if (event === 'SIGNED_IN' && /type=(signup|email|magiclink|invite)/.test(window.location.hash)) {
        setView('workspace')
        window.history.replaceState(null, '', window.location.pathname)
      }
    })
    return () => subscription.unsubscribe()
  }, [])

  const signOutUser = async () => {
    if (supabase) await supabase.auth.signOut()
    setSession(null)
    setNotifications([])
    setCaregiverMode(false)
    setView('home')
  }

  const themeValue = { theme, toggleTheme }
  const notificationValue = {
    notifications: notifications.map((n) => ({ ...n, read: readIds.has(n.id) })),
    markRead: (id) => setReadIds((s) => new Set(s).add(id)),
    markAllRead: () => setReadIds((s) => new Set([...s, ...notifications.map((n) => n.id)])),
    clearNotifications: () => { setReadIds((s) => new Set([...s, ...notifications.map((n) => n.id)])); setNotifications([]) },
  }

  // A patient's phone opened the tracker link: no sign-in, just share location with the device key.
  const trackerKey = /^#\/tracker\/([\w-]{16,64})/.exec(window.location.hash)?.[1]
  if (trackerKey) return <ThemeContext.Provider value={themeValue}><TrackerPage deviceKey={trackerKey} /></ThemeContext.Provider>

  if (view === 'reset' && session) {
    return <ThemeContext.Provider value={themeValue}><ResetPasswordPage goHome={() => setView('home')} onDone={() => setView('workspace')} /></ThemeContext.Provider>
  }

  if (view === 'login' || view === 'reset' || (view === 'workspace' && !session)) {
    return <ThemeContext.Provider value={themeValue}><AuthPage language={language} onAuthenticated={() => setView('workspace')} goHome={() => setView('home')} /></ThemeContext.Provider>
  }

  if (view === 'workspace') {
    let body
    if (me.error) {
      body = <main className="auth-page"><div className="live-center panel"><Icon name="alert" size={28} /><h2>Couldn't load your account</h2><p>{errorText(me.error)}</p><div className="live-actions"><button className="primary-btn" onClick={me.reload}>Try again</button><button className="secondary-btn" onClick={signOutUser}>Sign out</button></div></div></main>
    } else if (!me.data) {
      body = <main className="auth-page"><div className="live-center"><Loading /></div></main>
    } else {
      // Saving the choice makes backend-written text (escalation next steps) follow it too.
      const changeLanguage = (value) => {
        setLanguage(value)
        api.updateMe({ preferred_language: value }).then(() => setSavedLanguage(value), () => {})
      }
      const shared = { me: me.data, refreshMe: me.reload, language, savedLanguage, setLanguage: changeLanguage, goHome: () => setView('home'), onSignOut: signOutUser, setNotifications }
      const awaitingVerification = me.data.role === 'caregiver' && me.data.vaidya_application && !caregiverMode
      if (me.data.role === 'admin') body = <AdminApp {...shared} />
      else if (me.data.role === 'consultant') body = <ConsultantApp {...shared} />
      else if (me.data.role === 'counsellor') body = <CounsellorApp {...shared} />
      else if (awaitingVerification) body = <VerificationScreen me={me.data} refreshMe={me.reload} onSignOut={signOutUser} goHome={() => setView('home')} onContinue={() => setCaregiverMode(true)} />
      else body = <CaregiverApp {...shared} />
    }
    return <ThemeContext.Provider value={themeValue}><NotificationContext.Provider value={notificationValue}>{body}</NotificationContext.Provider></ThemeContext.Provider>
  }

  return (
    <ThemeContext.Provider value={themeValue}>
    <div className="app home-app">
      <nav className="navbar">
        <button className="logo" onClick={() => setView('home')} aria-label="iSmritiCare home">
          <LogoMark />
          <span className="logo-text"><strong>iSmritiCare</strong><small>Care Today. Clarity Tomorrow.</small></span>
        </button>
        <div className={`nav-links ${mobileMenu ? 'open' : ''}`}>
          {t.nav.map((item, index) => (
            <button key={item} onClick={() => {
              document.querySelector(['#home', '#features', '#audience', '#audience', '#process'][index])?.scrollIntoView({ behavior: 'smooth' })
              setMobileMenu(false)
            }}>{item}</button>
          ))}
        </div>
        <div className="nav-actions">
          <select aria-label="Select language" value={language} onChange={(e) => setLanguage(e.target.value)}><option value="en">EN</option><option value="hi">हि</option></select>
          <ThemeButton />
          <button className="login-btn" onClick={() => goToWorkspace()}>{session ? 'Workspace' : t.login}</button>
          <button className="menu-btn" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle menu"><Icon name={mobileMenu ? 'close' : 'menu'} /></button>
        </div>
      </nav>
      <main>
        <section className="hero" id="home">
          <div className="hero-orb orb-one" /><div className="hero-orb orb-two" />
          <div className="hero-content">
            <span className="tagline">{t.tagline}</span>
            <h1>{t.heroTitle}<br /><em>{t.heroAccent}</em></h1>
            <p>{t.heroText}</p>
            <div className="hero-buttons">
              <button className="primary-btn" onClick={() => goToWorkspace()}>{t.start}<Icon name="arrow" size={18} /></button>
              <button className="secondary-btn" onClick={() => document.querySelector('#process')?.scrollIntoView({ behavior: 'smooth' })}>{t.learn}</button>
            </div>
            <div className="trust-row"><span><Icon name="shield" size={16} /> Source-grounded</span><span><Icon name="user" size={16} /> Caregiver-first</span><span><Icon name="heart" size={16} /> Vaidya-supervised</span></div>
          </div>
          <div className="hero-visual">
            <div className="care-card main-care-card">
              <div className="care-card-head"><div className="avatar">RS</div><div><strong>Radha Sharma</strong><small>Daily care overview</small></div><span className="status-dot">Stable</span></div>
              <div className="wellness-score"><div className="score-ring"><span>82</span><small>care score</small></div><div className="score-copy"><span>Today’s wellbeing</span><strong>Good</strong><small><b>+6%</b> from last week</small></div></div>
              <div className="mini-metrics"><div><Icon name="moon" /><span>Sleep<strong>7.5 hrs</strong></span></div><div><Icon name="heart" /><span>Mood<strong>Calm</strong></span></div><div><Icon name="sun" /><span>Activity<strong>Good</strong></span></div></div>
            </div>
            <div className="floating-note note-assistant"><div className="note-icon"><Icon name="shield" /></div><div><small>Verified guidance</small><strong>Sources checked</strong></div><span className="verified-check">✓</span></div>
            <div className="floating-note note-review"><div className="note-icon review"><Icon name="calendar" /></div><div><small>Next review</small><strong>Dr. Mehta · Thu</strong></div></div>
          </div>
        </section>
        <section className="feature-strip" aria-label="Product highlights">{t.features.slice(0, 3).map((feature) => <div key={feature[0]}><span className="strip-icon"><Icon name={feature[2]} size={17} /></span><strong>{feature[0]}</strong></div>)}</section>
        <section className="features-section" id="features">
          <div className="section-heading"><span className="eyebrow">Everyday support</span><h2>{t.featuresTitle}</h2><p>{t.featuresText}</p></div>
          <div className="feature-grid">{t.features.map(([title, text, icon], index) => <article className="feature-card" key={title}><span className="feature-index">0{index + 1}</span><div className={`feature-icon feature-icon-${index}`}><Icon name={icon} size={24} /></div><h3>{title}</h3><p>{text}</p></article>)}</div>
        </section>
        <section className="audience" id="audience">
          <div className="audience-heading"><div><span className="eyebrow">The care circle</span><h2>{t.audienceTitle}</h2></div><p>{t.audienceText}</p></div>
          <div className="audience-cards">{t.audience.map(([title, text, icon], index) => <article className="audience-card" key={title}><span className="audience-number">0{index + 1}</span><div className="audience-icon"><Icon name={icon} size={29} /></div><h3>{title}</h3><p>{text}</p><button onClick={() => goToWorkspace()}>{index === 2 ? 'Open Vaidya workspace' : 'Explore workspace'} <Icon name="arrow" size={16} /></button></article>)}</div>
        </section>
        <section className="process" id="process"><div className="section-heading"><span className="eyebrow">How it works</span><h2>{t.processTitle}</h2></div><div className="process-line">{t.process.map(([title, text], index) => <div className="process-step" key={title}><span>{index + 1}</span><h3>{title}</h3><p>{text}</p></div>)}</div></section>
        <section className="cta"><div><span className="eyebrow">Start with one good day</span><h2>{t.footerTitle}</h2></div><button className="primary-btn" onClick={() => goToWorkspace()}>{t.demo}<Icon name="arrow" size={18} /></button></section>
      </main>
      <footer className="home-footer"><button className="logo footer-logo" onClick={() => setView('home')}><LogoMark /><span className="logo-text"><strong>iSmritiCare</strong><small>Care Today. Clarity Tomorrow.</small></span></button><p>© 2026 iSmritiCare AI. For supportive care, not emergency use.</p></footer>
    </div>
    </ThemeContext.Provider>
  )
}

export default App