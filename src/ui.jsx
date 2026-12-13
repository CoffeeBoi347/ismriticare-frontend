import { useContext, useEffect, useRef, useState } from 'react'
import { NotificationContext, ThemeContext } from './hooks'
import { errorText } from './api'
import { initials } from './labels'

export const Icon = ({ name, size = 20 }) => {
  const paths = {
    home: 'M3 11.5L12 4l9 7.5M5.5 10v9h13v-9M9 19v-6h6v6',
    check: 'M20 11.1V12a8 8 0 1 1-4.7-7.3M20 4l-9 9-3-3',
    chat: 'M21 15a4 4 0 0 1-4 4H8l-5 3v-16a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v9z',
    chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    report: 'M14 2H6a2 2 0 0 0-2 2v16h16V8l-6-6zm0 0v6h6M8 13h8M8 17h8',
    camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
    flask: 'M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3M7 15h10',
    user: 'M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10',
    calendar: 'M3 5h18v16H3V5zm0 5h18M7 3v4M17 3v4',
    heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z',
    moon: 'M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z',
    sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
    bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
    menu: 'M4 6h16M4 12h16M4 18h16',
    help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01',
    close: 'M6 6l12 12M18 6L6 18',
    logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
    arrow: 'M5 12h14M13 6l6 6-6 6',
    chevron: 'M9 18l6-6-6-6',
    eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    upload: 'M12 16V4m-5 5 5-5 5 5M4 20h16',
    trash: 'M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6',
    plus: 'M12 5v14M5 12h14',
    shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4',
    phone: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2z',
    pin: 'M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12zm0-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    pulse: 'M3 12h4l3-7 4 14 3-7h4',
    mood: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM8 14.5s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01',
    siren: 'M7 18v-6a5 5 0 0 1 10 0v6M5 21h14v-3H5zM12 3v2M4.2 6.2l1.4 1.4M19.8 6.2l-1.4 1.4',
    alert: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}

export function LogoMark() {
  return <span className="logo-mark"><img src="/ismriticare-logo.png" alt="" /></span>
}

export function ThemeButton() {
  const { theme, toggleTheme } = useContext(ThemeContext)
  return <button className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}><Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} /></button>
}

export function ErrorNote({ error, onRetry }) {
  if (!error) return null
  return <div className="live-note error" role="alert"><Icon name="alert" size={18} /><span>{errorText(error)}{error.requestId && <small> · ref {String(error.requestId).slice(0, 8)}</small>}</span>{onRetry && <button onClick={onRetry}>Retry</button>}</div>
}

export function Loading({ hi, text }) {
  return <div className="live-loading" role="status"><span className="live-spinner" />{text || (hi ? 'लोड हो रहा है…' : 'Loading…')}</div>
}

/** Shimmering placeholder shaped like the content that is loading. */
export function Skeleton({ variant = 'lines', lines = 3 }) {
  if (variant === 'header') return <div className="skel skel-header" aria-hidden="true"><i className="w40" /><i className="w25 thin" /></div>
  if (variant === 'chart') return <div className="skel skel-chart" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ height: `${35 + ((i * 37) % 50)}%` }} />)}</div>
  if (variant === 'panel') return <div className="skel skel-panel panel" aria-hidden="true"><i className="w25 thin" /><i className="w60" /><i /><i className="w80" /></div>
  return <div className="skel" role="status" aria-label="Loading">{Array.from({ length: lines }, (_, i) => <i key={i} className={i === lines - 1 ? 'w60' : ''} />)}</div>
}

export function Empty({ children }) {
  return <div className="live-empty">{children}</div>
}

export function Pill({ tone = 'neutral', children }) {
  return <span className={`live-pill ${tone}`}>{children}</span>
}

export function WorkspaceHeader({ title, subtitle, notify = true, profileName = '', profileRole = 'Caregiver', onProfileClick, onTour }) {
  const { notifications, markRead, markAllRead, clearNotifications } = useContext(NotificationContext)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const notificationRef = useRef(null)
  const unreadCount = notifications.filter((item) => !item.read).length

  useEffect(() => {
    if (!notificationsOpen) return undefined
    const closeOnOutsideClick = (event) => { if (!notificationRef.current?.contains(event.target)) setNotificationsOpen(false) }
    const closeOnEscape = (event) => { if (event.key === 'Escape') setNotificationsOpen(false) }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [notificationsOpen])

  const chip = <><span>{initials(profileName) === '—' ? 'IC' : initials(profileName)}</span><div><strong>{profileName}</strong><small>{profileRole}</small></div></>
  return (
    <header className="workspace-header">
      <div><h1>{title}</h1><p>{subtitle}</p></div>
      <div className="header-actions">
        <span className="header-theme"><ThemeButton /></span>
        {notify && <div className="notification-control" ref={notificationRef}>
          <button className="icon-button" aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'} aria-expanded={notificationsOpen} aria-controls="notification-panel" onClick={() => setNotificationsOpen((open) => !open)}>
            <Icon name="bell" />
            {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
          </button>
          {notificationsOpen && <div className="notification-panel" id="notification-panel" role="dialog" aria-label="Notifications">
            <div className="notification-panel-head"><div><strong>Notifications</strong><small>{unreadCount ? `${unreadCount} unread` : 'All caught up'}</small></div><button onClick={markAllRead} disabled={!unreadCount}>Mark all read</button></div>
            <div className="notification-list">
              {notifications.length ? notifications.map((item) => <button key={item.id} className={`notification-item ${item.read ? 'read' : 'unread'}`} onClick={() => markRead(item.id)}>
                <span className="notification-indicator" />
                <span className="notification-copy"><strong>{item.title}</strong><small>{item.message}</small><time>{item.time}</time></span>
              </button>) : <p className="notification-empty">You have no notifications.</p>}
            </div>
            {notifications.length > 0 && <button className="notification-clear" onClick={clearNotifications}>Clear all notifications</button>}
          </div>}
        </div>}
        {onTour && <button type="button" className="icon-button tour-launch" onClick={onTour} aria-label="Take the tour" title="Take the tour"><Icon name="help" size={18} /><span className="sr-only">Take the tour</span></button>}
        {onProfileClick
          ? <button type="button" className="profile-chip profile-chip-button" aria-label="Open profile" onClick={onProfileClick}>{chip}</button>
          : <div className="profile-chip">{chip}</div>}
      </div>
    </header>
  )
}

export function PatientSelector({ patients, selectedPatientId, setSelectedPatientId, hi, label }) {
  return <div className="patient-selector-bar panel">
    <span className="eyebrow">{label || (hi ? 'मरीज़ चुनें' : 'Select patient')}</span>
    <label><span>{hi ? 'मरीज़' : 'Patient'}</span><select aria-label={hi ? 'मरीज़ चुनें' : 'Select patient'} value={selectedPatientId || ''} onChange={(event) => setSelectedPatientId(event.target.value)}>{patients.map((patient) => <option key={patient.patient_id} value={patient.patient_id}>{patient.full_name}</option>)}</select></label>
  </div>
}

export function Sidebar({ items, active, setActive, language, setLanguage, goHome, onSignOut, primary }) {
  // Phones show a 5-slot bottom bar: the main pages, then "More" for the rest, language, theme and sign out.
  const hi = language === 'hi'
  const [moreOpen, setMoreOpen] = useState(false)
  const main = primary || (items.length > 5 ? items.slice(0, 4).map(([k]) => k) : items.map(([k]) => k))
  const extra = items.filter(([k]) => !main.includes(k))
  const go = (key) => { setActive(key); setMoreOpen(false) }
  useEffect(() => {
    if (!moreOpen) return undefined
    const close = (e) => { if (e.key === 'Escape') setMoreOpen(false) }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [moreOpen])
  const signOut = onSignOut || goHome
  return (
    <aside className="sidebar">
      <button className="workspace-logo" onClick={goHome}><LogoMark /><strong>iSmritiCare</strong></button>
      <nav>
        {items.map(([key, icon, text]) => <button key={key} className={`${active === key ? 'active' : ''} ${main.includes(key) ? '' : 'nav-extra'}`} aria-label={text} title={text} onClick={() => go(key)}><Icon name={icon} size={19} /><span>{text}</span></button>)}
        <button data-tour="language-theme" className={`nav-more ${extra.some(([k]) => k === active) || moreOpen ? 'active' : ''}`} aria-label={hi ? 'और' : 'More'} aria-expanded={moreOpen} onClick={() => setMoreOpen((o) => !o)}><Icon name="menu" size={19} /><span>{hi ? 'और' : 'More'}</span></button>
      </nav>
      <div className="sidebar-bottom" data-tour="language-theme"><select aria-label="Select language" value={language} onChange={(e) => setLanguage(e.target.value)}><option value="en">English</option><option value="hi">हिन्दी</option></select><ThemeButton /><button className="sign-out-btn" aria-label={hi ? 'साइन आउट' : 'Sign out'} title={hi ? 'साइन आउट' : 'Sign out'} onClick={signOut}><Icon name="logout" size={18} /><span>{hi ? 'साइन आउट' : 'Sign out'}</span></button></div>
      {moreOpen && <>
        <div className="more-scrim" onClick={() => setMoreOpen(false)} />
        <div className="more-sheet" role="dialog" aria-label={hi ? 'और विकल्प' : 'More'}>
          {extra.length > 0 && <div className="more-grid">{extra.map(([key, icon, text]) => <button key={key} className={active === key ? 'active' : ''} onClick={() => go(key)}><Icon name={icon} size={22} /><span>{text}</span></button>)}</div>}
          <div className="more-settings">
            <button onClick={() => { setLanguage(hi ? 'en' : 'hi'); setMoreOpen(false) }}><span className="more-lang">{hi ? 'EN' : 'हि'}</span>{hi ? 'Switch to English' : 'हिन्दी में देखें'}</button>
            <MoreTheme hi={hi} />
            <button onClick={signOut}><Icon name="logout" size={19} />{hi ? 'साइन आउट' : 'Sign out'}</button>
          </div>
        </div>
      </>}
    </aside>
  )
}

function MoreTheme({ hi }) {
  const { theme, toggleTheme } = useContext(ThemeContext)
  const dark = theme === 'dark'
  return <button onClick={toggleTheme}><Icon name={dark ? 'sun' : 'moon'} size={19} />{dark ? (hi ? 'लाइट मोड' : 'Light mode') : (hi ? 'डार्क मोड' : 'Dark mode')}</button>
}
