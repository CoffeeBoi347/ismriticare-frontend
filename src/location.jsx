// Live location for the family: where the tracker is now, the last two hours as a trail, and a safe zone around
// home. Leaving the zone emails every caregiver once (server side). Trackers: this app's tracker page on the
// patient's phone, the free Traccar Client app (keeps working in the background), or any GPS watch or tag
// that speaks the OsmAnd protocol. Map: OpenStreetMap via Leaflet.
import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import QRCode from 'qrcode'
import { api, errorText } from './api'
import { useLoad } from './hooks'
import { timeAgo } from './labels'
import { ErrorNote, Icon, LogoMark, PatientSelector, Pill, Skeleton, WorkspaceHeader } from './ui'

const T = (hi, en, hindi) => (hi ? hindi : en)
const POLL_MS = 15000
const fmtDist = (m, hi) => (m == null ? '' : m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} ${hi ? 'मीटर' : 'm'}`)
const clock = (iso, hi) => new Date(iso).toLocaleTimeString(hi ? 'hi-IN' : 'en-IN', { hour: 'numeric', minute: '2-digit' })
const css = (name, fallback) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback

/* ------------------------------------------------------------------ caregiver page */
export function LocationPage({ hi, list, selected, selectedPatientId, setSelectedPatientId, header }) {
  const loc = useLoad(() => api.location(selectedPatientId, 120), `loc:${selectedPatientId}`)
  const [editing, setEditing] = useState(false)
  const [picked, setPicked] = useState(null)
  const reload = loc.reload
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') reload() }, POLL_MS)
    return () => clearInterval(t)
  }, [reload])
  const d = loc.data
  const name = selected.full_name.split(' ')[0]
  const canEditZone = selected.my_access.access_scope !== 'view'
  return <>
    <WorkspaceHeader title={T(hi, 'Location', 'लोकेशन')} subtitle={T(hi, `Where ${name} is, and alerts if they leave the safe zone`, `${name} कहाँ हैं, और सुरक्षित दायरे से बाहर जाने पर अलर्ट`)} {...header} />
    <PatientSelector patients={list} selectedPatientId={selectedPatientId} setSelectedPatientId={setSelectedPatientId} hi={hi} label={T(hi, 'Location of', 'इनकी लोकेशन')} />
    <ErrorNote error={loc.error} onRetry={loc.reload} />
    {!d ? <Skeleton variant="panel" /> : <>
      <StatusBanner d={d} hi={hi} name={name} />
      <section className="panel lc-map-panel" data-tour="location-map">
        <LiveMap d={d} hi={hi} picking={editing} picked={picked} onPick={setPicked} />
        <div className="lc-map-foot">
          <small>{d.latest ? T(hi, `Updated ${timeAgo(d.latest.recorded_at, hi)} · refreshes every 15 s`, `${timeAgo(d.latest.recorded_at, hi)} अपडेट · हर 15 सेकंड में ताज़ा`) : T(hi, 'Waiting for the first position', 'पहली लोकेशन का इंतज़ार')}</small>
          {d.latest && <a className="secondary-btn" href={`https://www.google.com/maps/dir/?api=1&destination=${d.latest.lat},${d.latest.lon}`} target="_blank" rel="noreferrer"><Icon name="pin" size={16} />{T(hi, 'Directions', 'रास्ता देखें')}</a>}
          {canEditZone && !editing && <button className="secondary-btn" onClick={() => { setPicked(d.zone ? [d.zone.lat, d.zone.lon] : d.latest ? [d.latest.lat, d.latest.lon] : null); setEditing(true) }}>
            {d.zone ? T(hi, 'Change safe zone', 'सुरक्षित दायरा बदलें') : T(hi, 'Set safe zone', 'सुरक्षित दायरा तय करें')}</button>}
        </div>
        {editing && <ZoneEditor d={d} hi={hi} picked={picked} setPicked={setPicked} patientId={selectedPatientId} onDone={() => { setEditing(false); loc.reload() }} />}
      </section>
      <TrackerSetup d={d} hi={hi} patientId={selectedPatientId} name={name} onChange={loc.reload} />
      <p className="as-fine">{T(hi, 'Only family members on this patient’s care team can see their location; the Vaidya cannot. Positions older than 7 days are deleted. Track someone only with their agreement, or as their legal guardian.', 'इस मरीज़ की देखभाल टीम के परिवार वाले ही लोकेशन देख सकते हैं; वैद्य नहीं। 7 दिन से पुरानी लोकेशन मिटा दी जाती है। किसी को उनकी सहमति से, या कानूनी अभिभावक के रूप में ही ट्रैक करें।')}</p>
    </>}
  </>
}

function StatusBanner({ d, hi, name }) {
  if (!d.device && !d.latest) return <section className="panel lc-status none"><Icon name="pin" size={22} /><div><b>{T(hi, 'No tracker yet', 'अभी कोई ट्रैकर नहीं')}</b><p>{T(hi, `Set one up below: ${name}’s own phone works, or a small GPS watch or tag.`, `नीचे सेट करें: ${name} का अपना फ़ोन, या छोटी GPS घड़ी या टैग।`)}</p></div></section>
  if (!d.latest) return <section className="panel lc-status none"><Icon name="pin" size={22} /><div><b>{T(hi, 'Waiting for the first position', 'पहली लोकेशन का इंतज़ार')}</b><p>{T(hi, 'Open the tracker on their phone and tap Start.', 'उनके फ़ोन पर ट्रैकर खोलें और शुरू करें दबाएँ।')}</p></div></section>
  const battery = d.device?.battery != null ? ` · ${T(hi, 'battery', 'बैटरी')} ${Math.round(d.device.battery)}%` : ''
  if (d.state === 'outside') return <section className="panel lc-status out" role="alert"><Icon name="alert" size={24} /><div>
    <b>{T(hi, `${name} is outside the safe zone`, `${name} सुरक्षित दायरे से बाहर हैं`)}</b>
    <p>{T(hi, `${fmtDist(d.distance_m, hi)} from ${d.zone?.label || 'home'}`, `${d.zone?.label || 'घर'} से ${fmtDist(d.distance_m, hi)}`)}{d.device?.outside_since ? T(hi, ` since ${clock(d.device.outside_since, hi)}`, `, ${clock(d.device.outside_since, hi)} से`) : ''}{battery}{d.stale ? T(hi, ' · no recent signal', ' · हाल में सिग्नल नहीं') : ''}</p>
    <div className="live-actions"><a className="primary-btn" href={`https://www.google.com/maps/dir/?api=1&destination=${d.latest.lat},${d.latest.lon}`} target="_blank" rel="noreferrer"><Icon name="pin" size={16} />{T(hi, 'Go to them', 'उनके पास जाएँ')}</a><a className="secondary-btn" href="tel:112"><Icon name="phone" size={16} />112</a></div>
  </div></section>
  if (d.stale) return <section className="panel lc-status stale"><Icon name="bell" size={22} /><div><b>{T(hi, 'No recent signal', 'हाल में सिग्नल नहीं')}</b>
    <p>{T(hi, `Last seen ${timeAgo(d.latest.recorded_at, hi)}`, `आख़िरी बार ${timeAgo(d.latest.recorded_at, hi)}`)}{d.state === 'inside' ? T(hi, `, inside the safe zone`, `, सुरक्षित दायरे में`) : ''}{battery}. {T(hi, 'The phone may be off, out of battery, or the tracker stopped.', 'फ़ोन बंद हो सकता है, बैटरी ख़त्म, या ट्रैकर रुक गया।')}</p></div></section>
  if (d.state === 'no_zone') return <section className="panel lc-status none"><Icon name="pin" size={22} /><div><b>{T(hi, 'Tracking, but no safe zone yet', 'ट्रैकिंग चालू, पर सुरक्षित दायरा तय नहीं')}</b><p>{T(hi, 'Set a safe zone around home to get an alert if they wander off.', 'घर के आसपास सुरक्षित दायरा तय करें ताकि भटकने पर अलर्ट मिले।')}{battery}</p></div></section>
  return <section className="panel lc-status in"><Icon name="check" size={22} /><div><b>{T(hi, `${name} is inside the safe zone`, `${name} सुरक्षित दायरे में हैं`)}</b>
    <p>{T(hi, `${fmtDist(d.distance_m, hi)} from ${d.zone?.label || 'home'}`, `${d.zone?.label || 'घर'} से ${fmtDist(d.distance_m, hi)}`)}{battery}</p></div></section>
}

function LiveMap({ d, hi, picking, picked, onPick }) {
  const box = useRef(null)
  const map = useRef(null)
  const layers = useRef(null)
  const pickRef = useRef(onPick)
  const pickingRef = useRef(picking)
  useEffect(() => { pickRef.current = onPick; pickingRef.current = picking }, [onPick, picking])

  useEffect(() => {
    const m = L.map(box.current, { zoomControl: true, attributionControl: true }).setView([20.59, 78.96], 5)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(m)
    layers.current = L.layerGroup().addTo(m)
    m.on('click', (e) => { if (pickingRef.current) pickRef.current([e.latlng.lat, e.latlng.lng]) })
    map.current = m
    const ro = new ResizeObserver(() => m.invalidateSize())
    ro.observe(box.current)
    return () => { ro.disconnect(); m.remove(); map.current = null }
  }, [])

  const fitted = useRef(false)
  useEffect(() => {
    const m = map.current, g = layers.current
    if (!m || !g) return
    g.clearLayers()
    const accent = css('--tulsi', '#2e7d62'), bad = css('--tone-bad', '#c2412d'), ink = css('--neem', '#0f3a33')
    const zone = picking && picked ? { ...(d.zone || { radius_m: 300 }), lat: picked[0], lon: picked[1], radius_m: picked[2] || d.zone?.radius_m || 300 } : d.zone
    const pts = []
    if (zone) {
      L.circle([zone.lat, zone.lon], { radius: zone.radius_m, color: accent, weight: 2, dashArray: picking ? '6 6' : null, fillColor: accent, fillOpacity: 0.08 }).addTo(g)
        .bindTooltip(zone.label || T(hi, 'Safe zone', 'सुरक्षित दायरा'))
      L.circleMarker([zone.lat, zone.lon], { radius: 4, color: accent, fillColor: accent, fillOpacity: 1, weight: 1 }).addTo(g)
      pts.push([zone.lat, zone.lon])
    }
    if (d.trail.length > 1) L.polyline(d.trail.map((p) => [p.lat, p.lon]), { color: ink, weight: 3, opacity: 0.55 }).addTo(g)
    if (d.latest) {
      const out = d.state === 'outside'
      if (d.latest.accuracy_m) L.circle([d.latest.lat, d.latest.lon], { radius: d.latest.accuracy_m, stroke: false, fillColor: out ? bad : ink, fillOpacity: 0.12 }).addTo(g)
      L.circleMarker([d.latest.lat, d.latest.lon], { radius: 9, color: '#fff', weight: 3, fillColor: out ? bad : ink, fillOpacity: 1 }).addTo(g)
        .bindTooltip(`${T(hi, 'Now', 'अभी')} · ${clock(d.latest.recorded_at, hi)}`, { permanent: true, direction: 'top', offset: [0, -10], className: 'lc-tip' })
      pts.push([d.latest.lat, d.latest.lon])
    }
    if (!fitted.current && pts.length) {
      fitted.current = true
      let b = L.latLngBounds(pts)
      if (zone) b = b.extend(L.latLng(zone.lat, zone.lon).toBounds(zone.radius_m * 2))
      // the container may still be animating in: measure again, then fit
      setTimeout(() => { if (map.current) { map.current.invalidateSize(); map.current.fitBounds(b.pad(0.25), { maxZoom: 17 }) } }, 250)
    }
  }, [d, hi, picking, picked])

  useEffect(() => { box.current?.classList.toggle('picking', !!picking) }, [picking])
  return <div className="lc-map" ref={box} role="application" aria-label={T(hi, 'Map with the tracker position and safe zone', 'ट्रैकर की लोकेशन और सुरक्षित दायरे का नक्शा')} />
}

function ZoneEditor({ d, hi, picked, setPicked, patientId, onDone }) {
  const [label, setLabel] = useState(d.zone?.label || T(hi, 'Home', 'घर'))
  const radius = picked?.[2] || d.zone?.radius_m || 300
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const setRadius = (r) => picked && setPicked([picked[0], picked[1], r])
  const here = () => navigator.geolocation?.getCurrentPosition((p) => setPicked([p.coords.latitude, p.coords.longitude, radius]),
    (e) => setError({ message: e.message || T(hi, 'Couldn’t get this phone’s location.', 'इस फ़ोन की लोकेशन नहीं मिली।') }), { enableHighAccuracy: true, timeout: 15000 })
  const save = async () => {
    setBusy(true); setError(null)
    try { await api.setSafeZone(patientId, { label: label.trim() || 'Home', lat: picked[0], lon: picked[1], radius_m: radius }); onDone() } catch (e) { setError(e) } finally { setBusy(false) }
  }
  return <div className="lc-zone-editor">
    <p><b>{T(hi, 'Tap the map at the centre of the safe zone', 'नक्शे पर सुरक्षित दायरे के बीच में टैप करें')}</b>{T(hi, ', or use one of these:', ', या इनमें से एक चुनें:')}</p>
    <div className="live-actions">
      {d.latest && <button type="button" className="secondary-btn" onClick={() => setPicked([d.latest.lat, d.latest.lon, radius])}>{T(hi, 'Where the tracker is now', 'जहाँ ट्रैकर अभी है')}</button>}
      <button type="button" className="secondary-btn" onClick={here}>{T(hi, 'Where I am now', 'जहाँ मैं अभी हूँ')}</button>
    </div>
    <div className="cs-row">
      <label>{T(hi, 'Name', 'नाम')}<input value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} /></label>
      <label>{T(hi, `Radius: ${fmtDist(radius, hi)}`, `दायरा: ${fmtDist(radius, hi)}`)}<input type="range" min="100" max="2000" step="50" value={radius} disabled={!picked} onChange={(e) => setRadius(Number(e.target.value))} /></label>
    </div>
    <p className="as-fine">{T(hi, 'Make it a little bigger than home and the lane they usually walk in, so a normal walk doesn’t raise an alert. GPS can be off by 20–50 m indoors.', 'घर और रोज़ टहलने वाली गली से थोड़ा बड़ा रखें, ताकि सामान्य सैर पर अलर्ट न आए। घर के अंदर GPS 20–50 मीटर ग़लत हो सकता है।')}</p>
    <ErrorNote error={error} />
    <div className="live-actions"><button className="secondary-btn" type="button" onClick={onDone}>{T(hi, 'Cancel', 'रद्द करें')}</button>
      <button className="primary-btn" type="button" disabled={!picked || busy} onClick={save}>{T(hi, 'Save safe zone', 'सुरक्षित दायरा सहेजें')}</button></div>
  </div>
}

function TrackerSetup({ d, hi, patientId, name, onChange }) {
  const [setup, setSetup] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [qr, setQr] = useState(null)
  const [copied, setCopied] = useState('')
  const canManage = d.can_manage
  const link = setup ? `${window.location.origin}${window.location.pathname}${setup.web_tracker_path}` : ''
  useEffect(() => {
    if (!link) return
    let alive = true
    QRCode.toDataURL(link, { margin: 1, width: 220, errorCorrectionLevel: 'M' }).then((src) => { if (alive) setQr(src) }, () => {})
    return () => { alive = false }
  }, [link])
  const run = async (fn) => { setBusy(true); setError(null); try { await fn() } catch (e) { setError(e) } finally { setBusy(false) } }
  const show = () => run(async () => setSetup(await api.trackerSetup(patientId)))
  const create = () => run(async () => { setSetup(await api.createTracker(patientId, T(hi, `${name}'s phone`, `${name} का फ़ोन`))); onChange() })
  const remove = () => run(async () => { await api.removeTracker(patientId); setSetup(null); onChange() })
  const copy = (text, what) => navigator.clipboard?.writeText(text).then(() => { setCopied(what); setTimeout(() => setCopied(''), 1500) })

  if (!canManage) return d.device ? <section className="panel lc-setup"><p className="live-meta">{T(hi, `Tracker: ${d.device.label}. Only the managing caregiver can change it.`, `ट्रैकर: ${d.device.label}। इसे सिर्फ़ मुख्य देखभालकर्ता बदल सकते हैं।`)}</p></section> : null
  return <section className="panel lc-setup" data-tour="tracker-setup">
    <div className="panel-head"><div><span className="eyebrow">{T(hi, 'Tracker', 'ट्रैकर')}</span>
      <h2>{d.device ? d.device.label : T(hi, 'Set up a tracker', 'ट्रैकर सेट करें')}</h2></div>
      {d.device && <Pill tone={d.stale ? 'gold' : 'green'}>{d.stale ? T(hi, 'No signal', 'सिग्नल नहीं') : T(hi, 'Live', 'चालू')}</Pill>}</div>
    <ErrorNote error={error} />
    {!d.device && !setup && <>
      <p>{T(hi, 'Any of these can be the tracker. You get one secret key that only this tracker uses.', 'इनमें से कोई भी ट्रैकर बन सकता है। आपको एक गुप्त कुंजी मिलेगी जो सिर्फ़ यह ट्रैकर इस्तेमाल करता है।')}</p>
      <ul className="lc-options">
        <li><b>{T(hi, `${name}’s own phone`, `${name} का अपना फ़ोन`)}</b> {T(hi, 'Scan a QR code and tap Start. Simple; works while the page is open.', 'QR स्कैन करें और शुरू करें दबाएँ। आसान; पेज खुला रहने तक चलता है।')}</li>
        <li><b>Traccar Client</b> {T(hi, '(free app, Android and iPhone). Keeps sending in the background, even with the screen off.', '(मुफ़्त ऐप, Android और iPhone)। स्क्रीन बंद होने पर भी पीछे से भेजता रहता है।')}</li>
        <li><b>{T(hi, 'GPS watch or tag', 'GPS घड़ी या टैग')}</b> {T(hi, 'Any device that supports the OsmAnd / Traccar protocol, for someone who won’t carry a phone.', 'OsmAnd / Traccar प्रोटोकॉल वाला कोई भी डिवाइस, उनके लिए जो फ़ोन नहीं रखते।')}</li>
      </ul>
      <button className="primary-btn" disabled={busy} onClick={create}><Icon name="plus" size={17} />{T(hi, 'Create tracker key', 'ट्रैकर कुंजी बनाएँ')}</button>
    </>}
    {d.device && !setup && <div className="live-actions">
      <button className="secondary-btn" disabled={busy} onClick={show}>{T(hi, 'Show setup details', 'सेटअप जानकारी दिखाएँ')}</button>
    </div>}
    {setup && <div className="lc-setup-grid">
      <div className="lc-qr">
        {qr ? <img src={qr} alt={T(hi, 'QR code for the tracker page', 'ट्रैकर पेज का QR कोड')} width="180" height="180" /> : <Skeleton />}
        <p><b>{T(hi, 'On their phone', 'उनके फ़ोन पर')}</b>: {T(hi, 'scan, open the link, tap Start, and allow location.', 'स्कैन करें, लिंक खोलें, शुरू करें दबाएँ, और लोकेशन की अनुमति दें।')}</p>
        <button type="button" className="text-btn" onClick={() => copy(link, 'link')}>{copied === 'link' ? T(hi, 'Copied', 'कॉपी हुआ') : T(hi, 'Copy link to send on WhatsApp', 'WhatsApp पर भेजने के लिए लिंक कॉपी करें')}</button>
      </div>
      <div className="lc-traccar">
        <p><b>{T(hi, 'Traccar Client app or GPS device', 'Traccar Client ऐप या GPS डिवाइस')}</b></p>
        <ol>
          <li>{T(hi, 'Install Traccar Client from the Play Store or App Store.', 'Play Store या App Store से Traccar Client इंस्टॉल करें।')}</li>
          <li>{T(hi, 'Server URL:', 'सर्वर URL:')} <code>{setup.server_url}</code> <button type="button" className="text-btn" onClick={() => copy(setup.server_url, 'url')}>{copied === 'url' ? '✓' : T(hi, 'Copy', 'कॉपी')}</button></li>
          <li>{T(hi, 'Device identifier:', 'डिवाइस पहचान:')} <code>{setup.device_key}</code> <button type="button" className="text-btn" onClick={() => copy(setup.device_key, 'key')}>{copied === 'key' ? '✓' : T(hi, 'Copy', 'कॉपी')}</button></li>
          <li>{T(hi, 'Frequency 60 seconds, accuracy High, then switch Service status on.', 'फ़्रीक्वेंसी 60 सेकंड, एक्यूरेसी High, फिर Service status चालू करें।')}</li>
        </ol>
        <p className="as-fine">{T(hi, 'Keep the key private: anyone with it can send positions for this patient. Replacing it stops the old one at once.', 'कुंजी गुप्त रखें: इससे कोई भी इस मरीज़ की लोकेशन भेज सकता है। बदलने पर पुरानी तुरंत बंद हो जाती है।')}</p>
      </div>
      <div className="live-actions lc-danger">
        <button className="secondary-btn" disabled={busy} onClick={create}>{T(hi, 'Replace key', 'कुंजी बदलें')}</button>
        <button className="text-btn" disabled={busy} onClick={remove}>{T(hi, 'Remove tracker', 'ट्रैकर हटाएँ')}</button>
      </div>
    </div>}
  </section>
}

/* ------------------------------------------------------------------ the tracker page on the patient's phone (no sign-in) */
export function TrackerPage({ deviceKey }) {
  const [on, setOn] = useState(false)
  const [last, setLast] = useState(null)
  const [error, setError] = useState('')
  const watch = useRef(null)
  const lock = useRef(null)
  const lastSent = useRef(null)
  const hi = (navigator.language || '').startsWith('hi')

  useEffect(() => () => { if (watch.current != null) navigator.geolocation.clearWatch(watch.current); lock.current?.release?.() }, [])

  const send = async (pos) => {
    const { latitude: lat, longitude: lon, accuracy, speed } = pos.coords
    const prev = lastSent.current
    const now = pos.timestamp
    if (prev && now - prev.t < 20000 && Math.hypot((lat - prev.lat) * 111000, (lon - prev.lon) * 111000 * Math.cos((lat * Math.PI) / 180)) < 25) return
    lastSent.current = { t: now, lat, lon }
    let battery
    try { battery = navigator.getBattery ? Math.round((await navigator.getBattery()).level * 100) : null } catch { battery = null }
    try {
      const res = await api.sendFix({ id: deviceKey, lat, lon, accuracy, speed_kmh: speed != null && speed >= 0 ? speed * 3.6 : null, battery, timestamp: new Date(pos.timestamp).toISOString() })
      setLast({ at: now, accuracy, state: res?.state }); setError('')
    } catch (e) {
      setError(e.status === 404 ? T(hi, 'This tracker link was replaced or removed. Ask the family for the new one.', 'यह ट्रैकर लिंक बदल दिया गया या हटा दिया गया। परिवार से नया लिंक लें।') : errorText(e))
    }
  }
  const start = async () => {
    if (!navigator.geolocation) { setError(T(hi, 'This browser can’t share location.', 'यह ब्राउज़र लोकेशन साझा नहीं कर सकता।')); return }
    setOn(true); setError('')
    watch.current = navigator.geolocation.watchPosition(send, (e) => setError(e.code === 1
      ? T(hi, 'Location permission was denied. Allow location for this site in the browser settings.', 'लोकेशन की अनुमति नहीं मिली। ब्राउज़र सेटिंग में इस साइट को अनुमति दें।') : e.message), { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 })
    try { lock.current = await navigator.wakeLock?.request('screen') } catch { lock.current = null }
  }
  const stop = () => { if (watch.current != null) navigator.geolocation.clearWatch(watch.current); watch.current = null; lock.current?.release?.(); setOn(false) }

  return <main className="auth-page tracker-page">
    <section className="panel tracker-card">
      <div className="tracker-logo"><LogoMark /><strong>iSmritiCare</strong></div>
      <h1>{on ? T(hi, 'Sharing location', 'लोकेशन साझा हो रही है') : T(hi, 'Share location with family', 'परिवार के साथ लोकेशन साझा करें')}</h1>
      <p>{T(hi, 'Your family will see where this phone is, so they can find you if you lose your way. Keep this page open.', 'आपका परिवार देख पाएगा कि यह फ़ोन कहाँ है, ताकि रास्ता भटकने पर वे आपको ढूँढ सकें। यह पेज खुला रखें।')}</p>
      <div className={`tracker-pulse ${on ? 'on' : ''}`} aria-hidden="true"><Icon name="pin" size={40} /></div>
      {last && <p className="tracker-last" role="status">{T(hi, `Sent at ${new Date(last.at).toLocaleTimeString()}`, `${new Date(last.at).toLocaleTimeString()} पर भेजा`)}{last.accuracy ? ` · ±${Math.round(last.accuracy)} m` : ''}{last.state === 'outside' ? T(hi, ' · outside the safe zone', ' · सुरक्षित दायरे से बाहर') : last.state === 'inside' ? T(hi, ' · near home', ' · घर के पास') : ''}</p>}
      {error && <div className="auth-error" role="alert">{error}</div>}
      {on ? <button className="secondary-btn tracker-btn" onClick={stop}>{T(hi, 'Stop sharing', 'साझा करना बंद करें')}</button>
        : <button className="primary-btn tracker-btn" onClick={start}>{T(hi, 'Start', 'शुरू करें')}</button>}
      <p className="as-fine">{T(hi, 'Tip: for tracking with the screen off, the family can set up the free Traccar Client app on this phone instead.', 'सुझाव: स्क्रीन बंद होने पर भी ट्रैकिंग के लिए परिवार इस फ़ोन पर मुफ़्त Traccar Client ऐप सेट कर सकता है।')}</p>
    </section>
  </main>
}
