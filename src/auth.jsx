import { useEffect, useState } from 'react'
import { api, errorText } from './api'
import { supabase, supabaseConfigured } from './supabase'
import { Icon, LogoMark, ThemeButton } from './ui'

const QUALIFICATIONS = ['BAMS', 'MD (Ayurveda)', 'MS (Ayurveda)', 'PhD (Ayurveda)']
const COUNCILS = [
  'NCISM (National Commission for Indian System of Medicine)',
  'Maharashtra Council of Indian Medicine',
  'Karnataka Ayurveda and Unani Practitioners Board',
  'Delhi Bhartiya Chikitsa Parishad',
  'Gujarat Board of Ayurvedic and Unani Systems of Medicine',
  'Kerala State Medical Councils (Travancore-Cochin)',
  'Uttar Pradesh Bhartiya Chikitsa Parishad',
]
const EMPTY_VAIDYA = { applies_as: 'vaidya', qualification: 'BAMS', registration_number: '', council: '', experience_years: '', clinic: '' }
// Psychologists / psychotherapists who counsel caregivers register with the Rehabilitation Council of India.
const COUNSELLOR_QUALIFICATIONS = ['M.Phil Clinical Psychology', 'PsyD / PhD Clinical Psychology', 'MD / DNB Psychiatry', 'M.Phil Psychiatric Social Work', 'MA / MSc Psychology + PG Diploma in Counselling']
const RCI = 'Rehabilitation Council of India'
const isPsychiatrist = (q) => /psychiatry$/i.test(q || '') && !/social/i.test(q || '')
const EMPTY_COUNSELLOR = { applies_as: 'counsellor', qualification: COUNSELLOR_QUALIFICATIONS[0], registration_number: '', council: RCI, experience_years: '', clinic: '' }
const RESEND_SECONDS = 60

/** Clean up a Vaidya application form for the API / signup metadata. */
function applicationBody(v) {
  const years = String(v.experience_years).trim()
  return {
    applies_as: v.applies_as || 'vaidya',
    qualification: v.qualification.trim(),
    registration_number: v.registration_number.trim(),
    council: v.council.trim(),
    experience_years: years === '' ? null : Number(years),
    clinic: v.clinic.trim() || null,
  }
}

function friendlyAuthError(reason) {
  const msg = reason?.message || ''
  if (/Signups not allowed for otp|User not found|not found/i.test(msg)) return 'No account uses that email. Create an account first.'
  if (/expired|invalid.*(token|otp)|Token has expired/i.test(msg)) return 'That code is wrong or has expired. Request a new one.'
  if (/rate limit|security purposes|only request this after/i.test(msg)) return 'Too many attempts. Wait a minute, then try again.'
  if (/Invalid login credentials/i.test(msg)) return 'Wrong email or password.'
  if (/Email not confirmed/i.test(msg)) return 'Confirm your email first: open the link we sent you (check spam too).'
  return msg || 'Something went wrong. Please try again.'
}

function AuthShell({ goHome, children, story }) {
  return (
    <main className="auth-page">
      <header className="auth-header">
        <button className="logo" onClick={goHome}><LogoMark /><span className="logo-text"><strong>iSmritiCare</strong><small>Care Today. Clarity Tomorrow.</small></span></button>
        <ThemeButton />
      </header>
      <div className="auth-layout">
        <section className="auth-story">
          {story || <>
            <span className="eyebrow">Your care circle, connected</span>
            <h1>A little more support, every day.</h1>
            <p>Sign in to keep daily observations, family support and consultant guidance together.</p>
          </>}
          <div className="auth-promise"><Icon name="shield" /><span><strong>Your care comes first</strong><small>We never use an AI assistant to diagnose or prescribe.</small></span></div>
        </section>
        <section className="auth-card">{children}</section>
      </div>
    </main>
  )
}

function VaidyaFields({ value, onChange }) {
  const set = (key) => (e) => {
    const next = { ...value, [key]: e.target.value }
    // psychiatrists register with a medical council, psychologists with the RCI: swap the default if untouched
    if (key === 'qualification' && value.applies_as === 'counsellor') {
      if (isPsychiatrist(next.qualification) && next.council === RCI) next.council = ''
      if (!isPsychiatrist(next.qualification) && !next.council) next.council = RCI
    }
    onChange(next)
  }
  const counsellor = value.applies_as === 'counsellor'
  const psychiatrist = counsellor && isPsychiatrist(value.qualification)
  const quals = counsellor ? COUNSELLOR_QUALIFICATIONS : QUALIFICATIONS
  return <fieldset className="vaidya-fields">
    <legend>Your practice details</legend>
    <label>Qualification<select value={value.qualification} onChange={set('qualification')} required>{quals.map((q) => <option key={q}>{q}</option>)}</select></label>
    <label>{psychiatrist ? 'Medical registration number' : counsellor ? 'RCI registration (CRR) number' : 'Registration number'}<input value={value.registration_number} onChange={set('registration_number')} required minLength={3} maxLength={40} pattern="[A-Za-z0-9][A-Za-z0-9/\-. ]*" title="Letters, numbers, / - . and spaces" placeholder="As printed on your registration certificate" /></label>
    <label>Registering council or board<input list={counsellor ? undefined : 'ayur-councils'} value={value.council} onChange={set('council')} required minLength={2} maxLength={120} placeholder={psychiatrist ? 'e.g. Maharashtra Medical Council or NMC' : counsellor ? RCI : 'e.g. Maharashtra Council of Indian Medicine'} /></label>
    <datalist id="ayur-councils">{COUNCILS.map((c) => <option key={c} value={c} />)}</datalist>
    <div className="vaidya-row">
      <label>Years in practice<input type="number" min="0" max="70" inputMode="numeric" value={value.experience_years} onChange={set('experience_years')} placeholder="Optional" /></label>
      <label>Clinic or hospital<input value={value.clinic} onChange={set('clinic')} maxLength={120} placeholder="Optional" /></label>
    </div>
  </fieldset>
}

export function AuthPage({ language, onAuthenticated, goHome }) {
  const [mode, setMode] = useState('signin') // signin | signup | otp | forgot
  const [method, setMethod] = useState('email')
  const [accountType, setAccountType] = useState('caregiver')
  const [vaidya, setVaidya] = useState(EMPTY_VAIDYA)
  const chooseType = (t) => { setAccountType(t); if (t !== 'caregiver' && vaidya.applies_as !== t) setVaidya(t === 'counsellor' ? EMPTY_COUNSELLOR : EMPTY_VAIDYA) }
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (cooldown <= 0) return undefined
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const go = (next) => { setMode(next); setError(''); setNotice(''); setCode(''); setCodeSent(false); if (next === 'forgot') setMethod('email') }
  const identity = () => (method === 'phone' ? { phone: phone.trim() } : { email: email.trim() })

  const run = async (event, fn) => {
    event?.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      if (!supabase) throw new Error('Supabase is not configured.')
      await fn()
    } catch (reason) {
      setError(friendlyAuthError(reason))
    } finally {
      setBusy(false)
    }
  }

  const signIn = (e) => run(e, async () => {
    const { error: err } = await supabase.auth.signInWithPassword({ ...identity(), password })
    if (err) throw err
    onAuthenticated()
  })

  const signUp = (e) => run(e, async () => {
    // The DB trigger creates the profile from this metadata. The account is ALWAYS a caregiver account;
    // Vaidya details become a pending application that an admin must approve.
    const data = { full_name: name.trim(), phone: method === 'phone' ? phone.trim() : undefined, preferred_language: language }
    if (accountType !== 'caregiver') data.vaidya_application = applicationBody(vaidya)
    const { data: res, error: err } = await supabase.auth.signUp({
      ...identity(), password, options: { data, emailRedirectTo: window.location.origin },
    })
    if (err) throw err
    if (res.session) onAuthenticated()
    else setNotice('Account created. We sent a confirmation link to your email (check spam too). Open it, then sign in here.')
  })

  const sendCode = (e) => run(e, async () => {
    const { error: err } = await supabase.auth.signInWithOtp({ ...identity(), options: { shouldCreateUser: false, emailRedirectTo: window.location.origin } })
    if (err) throw err
    setCodeSent(true); setCooldown(RESEND_SECONDS); setCode('')
    setNotice(method === 'phone' ? `We sent a code by SMS to ${phone.trim()}.` : `We sent a code to ${email.trim()}. It expires in about an hour.`)
  })

  const verifyCode = (e) => run(e, async () => {
    const token = code.replace(/\D/g, '')
    const { error: err } = await supabase.auth.verifyOtp(method === 'phone'
      ? { phone: phone.trim(), token, type: 'sms' }
      : { email: email.trim(), token, type: 'email' })
    if (err) throw err
    onAuthenticated()
  })

  const sendReset = (e) => run(e, async () => {
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin })
    if (err) throw err
    setNotice(`If an account uses ${email.trim()}, a password reset link is on its way. Open it on this device.`)
  })

  const heading = {
    signin: ['Welcome back', 'Sign in with your email or mobile number and password.'],
    signup: ['Create your account', accountType === 'vaidya' ? 'Vaidya accounts are verified by our team before they can see patients.' : accountType === 'counsellor' ? 'Counsellor accounts are verified against the RCI or medical council register before caregivers are matched with you.' : 'Start with your email address or mobile number.'],
    otp: ['Sign in with a code', codeSent ? 'Enter the code we just sent you.' : 'We\'ll send a one-time code. No password needed.'],
    forgot: ['Reset your password', 'Enter your account email and we\'ll send you a reset link.'],
  }[mode]

  const methodTabs = mode !== 'forgot' && !(mode === 'otp' && codeSent) && <div className="auth-methods" role="tablist" aria-label="Sign-in method">
    <button type="button" role="tab" aria-selected={method === 'email'} className={method === 'email' ? 'active' : ''} onClick={() => { setMethod('email'); setError(''); setNotice('') }}>Email</button>
    <button type="button" role="tab" aria-selected={method === 'phone'} className={method === 'phone' ? 'active' : ''} onClick={() => { setMethod('phone'); setError(''); setNotice('') }}>Mobile</button>
  </div>

  const idField = method === 'phone'
    ? <label>Mobile number<input type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required pattern="^\+91[6-9]\d{9}$" title="Use +91 followed by a 10-digit Indian mobile number" placeholder="+919876543210" /></label>
    : <label>Email address<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" /></label>

  return (
    <AuthShell goHome={goHome}>
      <div className="auth-card-heading"><span className="eyebrow">Welcome to iSmritiCare</span><h2>{heading[0]}</h2><p>{heading[1]}</p></div>
      {!supabaseConfigured && <div className="supabase-setup"><strong>Supabase setup required</strong><span>Add the Supabase project URL and publishable key to <code>.env.local</code>, then restart <code>npm run dev</code>.</span></div>}
      {error && <div className="auth-error" role="alert">{error}</div>}
      {notice && <div className="auth-notice" role="status">{notice}</div>}

      {mode === 'signup' && <div className="account-type" role="radiogroup" aria-label="Account type">
        <button type="button" role="radio" aria-checked={accountType === 'caregiver'} className={accountType === 'caregiver' ? 'active' : ''} onClick={() => chooseType('caregiver')}><Icon name="heart" size={18} /><span><strong>Family caregiver</strong><small>Care for a parent or relative</small></span></button>
        <button type="button" role="radio" aria-checked={accountType === 'vaidya'} className={accountType === 'vaidya' ? 'active' : ''} onClick={() => chooseType('vaidya')}><Icon name="shield" size={18} /><span><strong>Vaidya</strong><small>Registered Ayurveda doctor</small></span></button>
        <button type="button" role="radio" aria-checked={accountType === 'counsellor'} className={accountType === 'counsellor' ? 'active' : ''} onClick={() => chooseType('counsellor')}><Icon name="chat" size={18} /><span><strong>Counsellor</strong><small>Psychologist or psychiatrist</small></span></button>
      </div>}

      {methodTabs}

      {mode === 'signin' && <form className="auth-form" onSubmit={signIn}>
        {idField}
        <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength="8" maxLength="72" required placeholder="Your password" /></label>
        <button className="primary-btn auth-submit" type="submit" disabled={busy || !supabaseConfigured}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <div className="auth-links">
          <button type="button" onClick={() => go('forgot')}>Forgot password?</button>
          <button type="button" onClick={() => go('otp')}>Sign in with a code instead</button>
        </div>
      </form>}

      {mode === 'otp' && !codeSent && <form className="auth-form" onSubmit={sendCode}>
        {idField}
        <button className="primary-btn auth-submit" type="submit" disabled={busy || !supabaseConfigured}>{busy ? 'Sending…' : 'Send code'}</button>
        <div className="auth-links"><button type="button" onClick={() => go('signin')}>Use my password instead</button></div>
      </form>}

      {mode === 'otp' && codeSent && <form className="auth-form" onSubmit={verifyCode}>
        <label>One-time code<input className="otp-input" value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, '').slice(0, 10))} inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={10} placeholder="••••••" autoFocus /></label>
        <button className="primary-btn auth-submit" type="submit" disabled={busy || code.length < 6}>{busy ? 'Checking…' : 'Verify and sign in'}</button>
        <div className="auth-links">
          <button type="button" disabled={cooldown > 0 || busy} onClick={sendCode}>{cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}</button>
          <button type="button" onClick={() => { setCodeSent(false); setNotice(''); setError('') }}>Change {method === 'phone' ? 'number' : 'email'}</button>
        </div>
      </form>}

      {mode === 'forgot' && <form className="auth-form" onSubmit={sendReset}>
        <label>Email address<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" /></label>
        <button className="primary-btn auth-submit" type="submit" disabled={busy || !supabaseConfigured}>{busy ? 'Sending…' : 'Send reset link'}</button>
        <div className="auth-links"><button type="button" onClick={() => go('signin')}>Back to sign in</button></div>
        <p className="auth-hint">Signed up with a mobile number? Use “Sign in with a code” instead.</p>
      </form>}

      {mode === 'signup' && <form className="auth-form" onSubmit={signUp}>
        <label>Full name<input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={50} placeholder={accountType === 'caregiver' ? 'Your name' : 'Dr. First Last'} /></label>
        {idField}
        <label>Password<input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength="8" maxLength="72" required placeholder="At least 8 characters" /></label>
        {accountType !== 'caregiver' && <VaidyaFields value={vaidya} onChange={setVaidya} />}
        <button className="primary-btn auth-submit" type="submit" disabled={busy || !supabaseConfigured}>{busy ? 'Creating account…' : accountType !== 'caregiver' ? 'Create account and request verification' : 'Create account'}</button>
      </form>}

      <p className="auth-switch">{mode === 'signup' ? 'Already have an account?' : 'New to iSmritiCare?'} <button type="button" onClick={() => go(mode === 'signup' ? 'signin' : 'signup')}>{mode === 'signup' ? 'Sign in' : 'Create account'}</button></p>
      <p className="auth-privacy"><Icon name="shield" size={14} /> {mode === 'signup' && accountType !== 'caregiver'
        ? 'We check your registration with your council before you can see any patient.'
        : 'Vaidya accounts are verified by the iSmritiCare team.'}</p>
    </AuthShell>
  )
}

/** Shown after the user opens a password-reset link (Supabase signs them in for recovery). */
export function ResetPasswordPage({ goHome, onDone }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (password !== confirm) { setError('The two passwords don\'t match.'); return }
    setBusy(true); setError('')
    try {
      const { error: err } = await supabase.auth.updateUser({ password })
      if (err) throw err
      setDone(true)
    } catch (reason) {
      setError(/same/i.test(reason?.message || '') ? 'Choose a password you haven\'t used here before.' : friendlyAuthError(reason))
    } finally {
      setBusy(false)
    }
  }

  return <AuthShell goHome={goHome}>
    <div className="auth-card-heading"><span className="eyebrow">Account recovery</span><h2>{done ? 'Password updated' : 'Choose a new password'}</h2><p>{done ? 'You\'re signed in with your new password.' : 'Use at least 8 characters.'}</p></div>
    {error && <div className="auth-error" role="alert">{error}</div>}
    {done
      ? <button className="primary-btn auth-submit" onClick={onDone}>Continue to iSmritiCare</button>
      : <form className="auth-form" onSubmit={submit}>
        <label>New password<input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength="8" maxLength="72" required autoFocus /></label>
        <label>Repeat new password<input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength="8" maxLength="72" required /></label>
        <button className="primary-btn auth-submit" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
      </form>}
  </AuthShell>
}

/** A caregiver account with a Vaidya application that is pending or was rejected. */
export function VerificationScreen({ me, refreshMe, onSignOut, goHome, onContinue }) {
  const app = me.vaidya_application
  const [form, setForm] = useState(() => ({ ...(app.applies_as === 'counsellor' ? EMPTY_COUNSELLOR : EMPTY_VAIDYA), qualification: app.qualification, council: app.council, registration_number: app.registration_number, experience_years: app.experience_years ?? '', clinic: app.clinic || '' }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = app.status === 'pending'

  const reapply = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try { await api.applyVaidya(applicationBody(form)); refreshMe() } catch (err) { setError(errorText(err)) } finally { setBusy(false) }
  }

  const story = <>
    <span className="eyebrow">{app.applies_as === 'counsellor' ? 'Counsellor verification' : 'Vaidya verification'}</span>
    <h1>{pending ? 'We\'re checking your registration.' : 'We couldn\'t verify your registration.'}</h1>
    <p>{pending
      ? (app.applies_as === 'counsellor'
        ? 'A member of the iSmritiCare team checks every counsellor against their council register (RCI or medical) before any caregiver is matched with them. This usually takes up to a day.'
        : 'A member of the iSmritiCare team checks every Vaidya against their council register before they can see any patient. This usually takes up to a day.')
      : 'Check the details below, correct them, and send your application again.'}</p>
  </>

  return <AuthShell goHome={goHome} story={story}>
    <div className="auth-card-heading"><span className="eyebrow">{me.full_name || me.email}</span><h2>{pending ? 'Verification pending' : 'Application not approved'}</h2>
      <p>Submitted {new Date(app.submitted_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</p></div>
    {!pending && app.review_note && <div className="auth-error" role="status"><strong>Reason: </strong>{app.review_note}</div>}
    {error && <div className="auth-error" role="alert">{error}</div>}
    {pending
      ? <>
        <dl className="verify-details">
          <div><dt>Qualification</dt><dd>{app.qualification}</dd></div>
          <div><dt>Registration number</dt><dd>{app.registration_number}</dd></div>
          <div><dt>Council or board</dt><dd>{app.council}</dd></div>
          {app.experience_years != null && <div><dt>Years in practice</dt><dd>{app.experience_years}</dd></div>}
          {app.clinic && <div><dt>Clinic</dt><dd>{app.clinic}</dd></div>}
        </dl>
        <div className="verify-actions">
          <button className="primary-btn" onClick={refreshMe}>Check status</button>
          <button className="secondary-btn" onClick={onContinue}>Use as a family caregiver meanwhile</button>
          <button className="text-btn" onClick={onSignOut}>Sign out</button>
        </div>
      </>
      : <form className="auth-form" onSubmit={reapply}>
        <VaidyaFields value={form} onChange={setForm} />
        <button className="primary-btn auth-submit" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send application again'}</button>
        <div className="auth-links"><button type="button" onClick={onContinue}>Use as a family caregiver</button><button type="button" onClick={onSignOut}>Sign out</button></div>
      </form>}
  </AuthShell>
}