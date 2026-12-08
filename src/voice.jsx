// "Say it instead of tapping": Chrome's speech recognition turns speech into text, voiceParse.js turns the text
// into check-in fields with keyword rules. Nothing is saved until the caregiver presses Save, and every field
// stays editable. A typed box does the same without a microphone.
import { useEffect, useRef, useState } from 'react'
import { parseCheckIn } from './voiceParse'
import { AGITATION, APPETITE, MOOD, SLEEP_QUALITY, label } from './labels'

const T = (hi, en, hindi) => (hi ? hindi : en)
const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null
const ANDROID = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)
const SILENCE_MS = 2500

const ERRORS = {
  'not-allowed': ['Microphone permission is blocked. Allow it from the lock icon in the address bar, or type below.', 'माइक की अनुमति बंद है। एड्रेस बार के ताले वाले आइकन से अनुमति दें, या नीचे लिखें।'],
  'service-not-allowed': ['This browser blocked speech recognition. Use Chrome, or type below.', 'इस ब्राउज़र ने आवाज़ पहचान रोक दी है। Chrome इस्तेमाल करें, या नीचे लिखें।'],
  'no-speech': ['Didn’t hear anything. Tap the mic and speak a little closer.', 'कुछ सुनाई नहीं दिया। माइक दबाएँ और थोड़ा पास से बोलें।'],
  'audio-capture': ['No microphone found. Type below instead.', 'माइक नहीं मिला। नीचे लिखें।'],
  network: ['Speech recognition needs internet in Chrome. Type below instead.', 'Chrome में आवाज़ पहचान के लिए इंटरनेट चाहिए। नीचे लिखें।'],
}

function MicIcon({ size = 26 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" /></svg>
}

function chip(h, hi) {
  const yn = (v) => (v === 'yes' ? T(hi, 'yes', 'हाँ') : T(hi, 'no', 'नहीं'))
  switch (h.field) {
    case 'hours': return T(hi, `Sleep ${h.value} h`, `नींद ${h.value} घंटे`)
    case 'quality': return `${T(hi, 'Sleep', 'नींद')}: ${label(SLEEP_QUALITY, h.value, hi)}`
    case 'appetite': return `${T(hi, 'Appetite', 'भूख')}: ${label(APPETITE, h.value, hi)}`
    case 'mood': return `${T(hi, 'Mood', 'मनोदशा')}: ${label(MOOD, h.value, hi)}`
    case 'agitation': return `${T(hi, 'Restlessness', 'बेचैनी')}: ${label(AGITATION, h.value, hi)}`
    case 'fall': return `${T(hi, 'Fall', 'गिरना')}: ${yn(h.value)}`
    case 'head_struck': return `${T(hi, 'Head hit', 'सिर पर चोट')}: ${yn(h.value)}`
    case 'lost_consciousness': return `${T(hi, 'Fainted', 'बेहोश')}: ${yn(h.value)}`
    case 'able_to_get_up': return `${T(hi, 'Got up', 'उठ पाए')}: ${yn(h.value)}`
    default: return h.field
  }
}
const MISSING = { sleep: ['sleep', 'नींद'], appetite: ['appetite', 'भूख'], mood: ['mood', 'मनोदशा'], agitation: ['restlessness', 'बेचैनी'], fall: ['falls', 'गिरना'] }

const score = (text) => parseCheckIn(text).heard.length

export function VoiceCheckIn({ hi, name, disabled, onApply, onUndo }) {
  const [listening, setListening] = useState(false)
  const [live, setLive] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [lang, setLang] = useState('hi-IN')
  const [typed, setTyped] = useState('')
  const [typeOpen, setTypeOpen] = useState(!SR)
  const rec = useRef(null)
  const timer = useRef(null)
  const finalText = useRef('')

  useEffect(() => () => { clearTimeout(timer.current); rec.current?.abort?.() }, [])

  const apply = (text) => {
    const clean = text.replace(/\s+/g, ' ').trim()
    if (!clean) return
    const parsed = parseCheckIn(clean)
    setResult({ text: clean, ...parsed })
    onApply(parsed.fields, clean)
  }

  const stop = () => { clearTimeout(timer.current); rec.current?.stop() }

  const start = () => {
    if (!SR || disabled) return
    setError(null); setResult(null); setLive(''); finalText.current = ''
    const r = new SR()
    r.lang = lang
    r.interimResults = true
    r.continuous = !ANDROID // Android repeats phrases in continuous mode
    r.maxAlternatives = 3
    r.onresult = (event) => {
      let done = '', interim = ''
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i]
        if (res.isFinal) {
          // of Chrome's alternatives, keep the one our rules understand best
          const alts = Array.from({ length: res.length }, (_, k) => res[k].transcript)
          done += ' ' + alts.reduce((best, a) => (score(a) > score(best) ? a : best), alts[0])
        } else interim += ' ' + res[0].transcript
      }
      finalText.current = done
      setLive((done + interim).trim())
      clearTimeout(timer.current)
      timer.current = setTimeout(() => r.stop(), SILENCE_MS)
    }
    r.onerror = (e) => { if (e.error !== 'aborted') setError(ERRORS[e.error] || [`Speech recognition stopped (${e.error}). Type below instead.`, `आवाज़ पहचान रुक गई (${e.error})। नीचे लिखें।`]) }
    r.onend = () => { setListening(false); clearTimeout(timer.current); apply(finalText.current || '') }
    rec.current = r
    try { r.start(); setListening(true) } catch { setError(ERRORS['service-not-allowed']) }
  }

  const example = T(hi, '“Slept 5 hours last night, ate less, was a bit restless”', '“रात को 5 घंटे सोई, खाना कम खाया, थोड़ी बेचैन थी”')
  return <section className={`voice-card ${listening ? 'listening' : ''}`} data-tour="voice-checkin" aria-labelledby="voice-title">
    <div className="voice-main">
      {SR && <button type="button" className="mic-btn" onClick={listening ? stop : start} disabled={disabled} aria-pressed={listening}
        aria-label={listening ? T(hi, 'Stop listening', 'सुनना बंद करें') : T(hi, 'Speak the check-in', 'बोलकर चेक-इन भरें')}>
        <MicIcon /><span className="mic-ring" aria-hidden="true" /></button>}
      <div className="voice-text">
        <h3 id="voice-title">{listening ? T(hi, 'Listening… speak naturally', 'सुन रहे हैं… आराम से बोलें') : T(hi, 'Say it instead of tapping', 'टैप करने के बजाय बोलें')}</h3>
        {listening || live ? <p className="voice-live" aria-live="polite">{live || '…'}</p>
          : <p className="voice-hint">{T(hi, `Tap the mic and tell us how ${name || 'they'} slept, ate and felt today. For example: `, `माइक दबाएँ और बताएँ कि ${name || 'वे'} आज कैसे सोए, खाया और कैसा महसूस किया। जैसे: `)}<i>{example}</i></p>}
      </div>
    </div>
    {result && <div className="voice-result" aria-live="polite">
      {result.heard.length ? <>
        <span className="voice-label">{T(hi, 'Filled in:', 'भरा गया:')}</span>
        <ul className="voice-chips">{result.heard.map((h) => <li key={h.field} title={h.text}>{chip(h, hi)}</li>)}</ul>
        {result.missing.length > 0 && <p className="voice-missing">{T(hi, `Didn’t hear about ${result.missing.map((m) => MISSING[m][0]).join(', ')}. Tap below if you know.`, `${result.missing.map((m) => MISSING[m][1]).join(', ')} के बारे में नहीं सुना। पता हो तो नीचे चुनें।`)}</p>}
        <button type="button" className="text-btn" onClick={() => { setResult(null); setLive(''); onUndo() }}>{T(hi, 'Undo', 'वापस लें')}</button>
      </> : <p className="voice-missing">{T(hi, 'Couldn’t pick out any answers from that. Try saying it like the example, or tap the choices below.', 'इसमें से कोई जवाब नहीं समझ पाए। उदाहरण की तरह बोलकर देखें, या नीचे चुनें।')}</p>}
    </div>}
    {error && <p className="voice-error" role="alert">{T(hi, error[0], error[1])}</p>}
    <div className="voice-foot">
      {SR && <div className="voice-lang" role="group" aria-label={T(hi, 'Speaking language', 'बोलने की भाषा')}>
        {[['hi-IN', 'हिन्दी'], ['en-IN', 'English']].map(([v, l]) => <button type="button" key={v} className={lang === v ? 'active' : ''} aria-pressed={lang === v} onClick={() => setLang(v)} disabled={listening}>{l}</button>)}
      </div>}
      <button type="button" className="text-btn" onClick={() => setTypeOpen((o) => !o)} aria-expanded={typeOpen}>{T(hi, 'Type instead', 'लिखकर भरें')}</button>
    </div>
    {typeOpen && <div className="voice-type">
      <textarea value={typed} maxLength={500} onChange={(e) => setTyped(e.target.value)} placeholder={T(hi, 'Write it the way you would say it', 'जैसे बोलते, वैसे ही लिखें')} aria-label={T(hi, 'Describe the day', 'दिन के बारे में लिखें')} />
      <button type="button" className="secondary-btn" disabled={disabled || typed.trim().length < 3} onClick={() => apply(typed)}>{T(hi, 'Fill the form', 'फ़ॉर्म भरें')}</button>
    </div>}
    <p className="voice-fine">{T(hi, 'Your browser’s speech service turns your voice into text (in Chrome, that is Google). Only the text is used, and nothing is saved until you press Save. Check the choices below first.', 'आपके ब्राउज़र की आवाज़ सेवा (Chrome में Google) आवाज़ को टेक्स्ट में बदलती है। सिर्फ़ टेक्स्ट इस्तेमाल होता है, और सहेजें दबाने तक कुछ सेव नहीं होता। पहले नीचे के जवाब जाँच लें।')}</p>
  </section>
}
