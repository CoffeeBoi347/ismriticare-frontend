/* Medical investigations: past and new reports (lab tests, scans, ECGs, prescriptions, discharge summaries) as
   photos or PDFs. Photos are re-drawn in the browser before upload: that removes hidden location and camera
   details, fixes rotation and shrinks big phone photos. The server checks and strips again. No AI reads these
   files; the Vaidya does. */
import { useRef, useState } from 'react'
import { api, errorText, newKey } from './api'
import { useLoad } from './hooks'
import { Empty, ErrorNote, Icon, PatientSelector, Pill, Skeleton, WorkspaceHeader } from './ui'

const T = (hi, en, hindi) => (hi ? hindi : en)
const MAX_BYTES = 10 * 1024 * 1024
const MAX_SIDE = 2000
const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf'
const KINDS = {
  lab: ['Lab test', 'लैब जाँच'],
  imaging: ['Scan / X-ray / MRI', 'स्कैन / एक्स-रे / MRI'],
  ecg: ['ECG', 'ECG'],
  prescription: ['Prescription', 'पर्चा (प्रिस्क्रिप्शन)'],
  discharge: ['Discharge summary', 'डिस्चार्ज समरी'],
  other: ['Other report', 'अन्य रिपोर्ट'],
}
const kindLabel = (k, hi) => (KINDS[k] || KINDS.other)[hi ? 1 : 0]
const sizeText = (b) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)
const today = () => new Date().toISOString().slice(0, 10)

function readBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1] || '')
    r.onerror = () => reject(new Error('read'))
    r.readAsDataURL(blob)
  })
}

/* Turn a chosen file into what the API accepts. Photos become a clean JPEG; PDFs go as they are. */
async function prepareFile(file, hi) {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
  if (isPdf) {
    if (file.size > MAX_BYTES) throw new Error(T(hi, 'This PDF is over 10 MB. Take photos of the pages instead.', 'यह PDF 10 MB से बड़ी है। इसकी जगह पन्नों की फ़ोटो लें।'))
    return { mime: 'application/pdf', name: file.name, size: file.size, data: await readBase64(file), preview: null }
  }
  if (!file.type.startsWith('image/')) throw new Error(T(hi, 'Only photos and PDF files can be uploaded.', 'सिर्फ़ फ़ोटो और PDF फ़ाइलें अपलोड हो सकती हैं।'))
  let bmp
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }) } catch {
    throw new Error(T(hi, 'This photo format can\'t be opened here (for example HEIC). Take a screenshot of it and upload that.', 'यह फ़ोटो फ़ॉर्मेट यहाँ नहीं खुलता (जैसे HEIC)। इसका स्क्रीनशॉट लेकर अपलोड करें।'))
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86))
  if (!blob) throw new Error(T(hi, 'The photo could not be prepared. Please try again.', 'फ़ोटो तैयार नहीं हो सकी। फिर से कोशिश करें।'))
  if (blob.size > MAX_BYTES) throw new Error(T(hi, 'This photo is too large even after shrinking.', 'छोटा करने के बाद भी यह फ़ोटो बहुत बड़ी है।'))
  const name = file.name.replace(/\.[^.]+$/, '') + '.jpg'
  return { mime: 'image/jpeg', name, size: blob.size, data: await readBase64(blob), preview: URL.createObjectURL(blob) }
}

function UploadForm({ patientId, hi, onDone, onCancel }) {
  const [prepared, setPrepared] = useState(null)
  const [kind, setKind] = useState('lab')
  const [title, setTitle] = useState('')
  const [reportDate, setReportDate] = useState('')
  const [lab, setLab] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const key = useRef(newKey())
  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(''); setBusy('prepare')
    try {
      const p = await prepareFile(file, hi)
      setPrepared(p)
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 120))
      key.current = newKey()
    } catch (err) { setError(err.message) } finally { setBusy('') }
  }
  const submit = async (e) => {
    e.preventDefault()
    if (!prepared) { setError(T(hi, 'Choose a photo or PDF first.', 'पहले फ़ोटो या PDF चुनें।')); return }
    setBusy('upload'); setError('')
    try {
      await api.uploadInvestigation(patientId, {
        kind, title: title.trim() || kindLabel(kind, false), report_date: reportDate || null, lab_name: lab.trim() || null,
        notes: notes.trim() || null, file_name: prepared.name, mime_type: prepared.mime, data_base64: prepared.data,
      }, key.current)
      onDone()
    } catch (err) { setError(errorText(err, hi)) } finally { setBusy('') }
  }
  return <form className="panel vt-form inv-form" onSubmit={submit}>
    <h3>{T(hi, 'Add a report', 'रिपोर्ट जोड़ें')}</h3>
    <div className="inv-pick">
      <label className="secondary-btn inv-file-btn"><Icon name="upload" size={17} />{T(hi, 'Choose photo or PDF', 'फ़ोटो या PDF चुनें')}
        <input type="file" accept={ACCEPT} onChange={pick} hidden /></label>
      <label className="secondary-btn inv-file-btn inv-camera"><Icon name="camera" size={17} />{T(hi, 'Take a photo', 'फ़ोटो लें')}
        <input type="file" accept="image/*" capture="environment" onChange={pick} hidden /></label>
    </div>
    {busy === 'prepare' && <p className="live-meta">{T(hi, 'Preparing the file…', 'फ़ाइल तैयार हो रही है…')}</p>}
    {prepared && <div className="inv-chosen">
      {prepared.preview ? <img src={prepared.preview} alt="" /> : <span className="inv-pdf-badge">PDF</span>}
      <span><strong>{prepared.name}</strong><small>{sizeText(prepared.size)}</small></span>
    </div>}
    <fieldset className="vt-field"><legend>{T(hi, 'Type of report', 'रिपोर्ट का प्रकार')}</legend>
      <div className="vt-choice">{Object.keys(KINDS).map((k) => <button type="button" key={k} className={kind === k ? 'selected' : ''} aria-pressed={kind === k} onClick={() => setKind(k)}>{kindLabel(k, hi)}</button>)}</div>
    </fieldset>
    <div className="inv-grid">
      <label>{T(hi, 'Name of the report', 'रिपोर्ट का नाम')}<input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder={T(hi, 'e.g. CBC and thyroid', 'जैसे CBC और थायरॉइड')} /></label>
      <label>{T(hi, 'Report date', 'रिपोर्ट की तारीख़')}<input type="date" value={reportDate} max={today()} onChange={(e) => setReportDate(e.target.value)} /></label>
      <label>{T(hi, 'Lab or hospital (optional)', 'लैब या अस्पताल (वैकल्पिक)')}<input value={lab} maxLength={120} onChange={(e) => setLab(e.target.value)} /></label>
    </div>
    <label className="inv-notes">{T(hi, 'Note for the Vaidya (optional)', 'वैद्य के लिए नोट (वैकल्पिक)')}<textarea rows={2} value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} /></label>
    <p className="as-fine">{T(hi, 'Photos are saved without location or camera details. PDFs must not be password-protected. Up to 10 MB. Only your family and the assigned Vaidya can open these files.', 'फ़ोटो बिना लोकेशन या कैमरा जानकारी के सहेजी जाती हैं। PDF पर पासवर्ड नहीं होना चाहिए। अधिकतम 10 MB। ये फ़ाइलें सिर्फ़ आपका परिवार और तय वैद्य खोल सकते हैं।')}</p>
    {error && <p className="inv-error" role="alert">{error}</p>}
    <div className="live-actions">
      <button type="button" className="secondary-btn" onClick={onCancel}>{T(hi, 'Cancel', 'रद्द करें')}</button>
      <button className="primary-btn" disabled={!!busy || !prepared}>{busy === 'upload' ? T(hi, 'Uploading…', 'अपलोड हो रहा है…') : T(hi, 'Upload report', 'रिपोर्ट अपलोड करें')}</button>
    </div>
  </form>
}

function ReportRow({ r, hi, patientId, canReview, onChanged }) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const [note, setNote] = useState('')
  const run = async (what, fn) => {
    setBusy(what); setError('')
    try { await fn() } catch (err) { setError(errorText(err, hi)) } finally { setBusy('') }
  }
  const view = () => run('view', async () => {
    const tab = window.open('', '_blank') // open now, inside the click, so pop-up blockers allow it
    const link = await api.investigationFile(patientId, r.id)
    if (tab) tab.location.href = link.url
    else window.location.assign(link.url)
  })
  const meta = [kindLabel(r.kind, hi), r.report_date, r.lab_name, sizeText(r.size_bytes)].filter(Boolean).join(' · ')
  return <li className={`inv-row ${r.reviewed_at ? '' : 'is-new'}`}>
    <span className="inv-icon" aria-hidden="true">{r.mime_type === 'application/pdf' ? 'PDF' : <Icon name="eye" size={18} />}</span>
    <div className="inv-body">
      <div className="inv-title"><strong>{r.title}</strong>
        {r.reviewed_at ? <Pill tone="green">{T(hi, 'Seen by Vaidya', 'वैद्य ने देखी')}</Pill> : <Pill tone="gold">{T(hi, 'New', 'नई')}</Pill>}</div>
      <small className="live-meta">{meta}</small>
      <small className="live-meta">{(() => { const who = (r.uploaded_by_name || T(hi, 'the care team', 'देखभाल टीम')) + (r.uploaded_by_role === 'consultant' ? T(hi, ' (Vaidya)', ' (वैद्य)') : ''); return T(hi, `Added by ${who}`, `${who} ने जोड़ी`) })()}</small>
      {r.notes && <p className="inv-note">{r.notes}</p>}
      {r.reviewed_at && r.review_note && <p className="inv-review"><strong>{r.reviewed_by_name || 'Vaidya'}:</strong> {r.review_note}</p>}
      {reviewing && <div className="inv-review-form">
        <textarea rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note for the family, e.g. 'Sugar fine; repeat HbA1c in 3 months'" />
        <div className="live-actions"><button type="button" className="text-btn" onClick={() => setReviewing(false)}>Cancel</button>
          <button type="button" className="primary-btn" disabled={!!busy} onClick={() => run('review', async () => { await api.reviewInvestigation(patientId, r.id, note); setReviewing(false); onChanged() })}>Mark reviewed</button></div>
      </div>}
      {error && <p className="inv-error" role="alert">{error}</p>}
    </div>
    <div className="inv-actions">
      <button type="button" className="secondary-btn" disabled={busy === 'view'} onClick={view}>{busy === 'view' ? T(hi, 'Opening…', 'खुल रहा है…') : T(hi, 'View', 'देखें')}</button>
      {canReview && !r.reviewed_at && !reviewing && <button type="button" className="secondary-btn" onClick={() => setReviewing(true)}>Review</button>}
      {r.can_delete && (confirm
        ? <button type="button" className="text-btn inv-danger" disabled={busy === 'delete'} onClick={() => run('delete', async () => { await api.deleteInvestigation(patientId, r.id); onChanged() })}>{T(hi, 'Confirm remove', 'हटाना पक्का करें')}</button>
        : <button type="button" className="text-btn" onClick={() => setConfirm(true)}>{T(hi, 'Remove', 'हटाएँ')}</button>)}
    </div>
  </li>
}

export function InvestigationsPanel({ patientId, hi = false, audience = 'caregiver', name }) {
  const data = useLoad(() => api.investigations(patientId), `inv:${patientId}`)
  const [adding, setAdding] = useState(false)
  const [done, setDone] = useState(false)
  const d = data.data
  const vaidya = audience === 'vaidya'
  return <section className="panel live-section inv-panel" data-tour={vaidya ? 'record-investigations' : 'investigations'}>
    <div className="panel-head">
      <div><span className="eyebrow">{T(hi, 'Medical investigations', 'जाँच रिपोर्ट')}</span>
        {d && <small className="live-meta">{d.items.length ? `${d.items.length} ${T(hi, d.items.length === 1 ? 'report' : 'reports', 'रिपोर्ट')}${d.unreviewed ? ` · ${d.unreviewed} ${T(hi, 'not yet seen by the Vaidya', 'वैद्य ने अभी नहीं देखीं')}` : ''}` : ''}</small>}</div>
      {d?.can_upload && !adding && <button className="primary-btn" onClick={() => { setDone(false); setAdding(true) }}><Icon name="plus" size={17} />{T(hi, 'Add report', 'रिपोर्ट जोड़ें')}</button>}
    </div>
    <ErrorNote error={data.error} onRetry={data.reload} />
    {done && <p className="inv-done" role="status">{T(hi, 'Report uploaded. The Vaidya will see it in the patient record.', 'रिपोर्ट अपलोड हो गई। वैद्य इसे मरीज़ के रिकॉर्ड में देखेंगे।')}</p>}
    {adding && <UploadForm patientId={patientId} hi={hi} onCancel={() => setAdding(false)} onDone={() => { setAdding(false); setDone(true); data.reload() }} />}
    {!d ? <Skeleton variant="panel" /> : !d.items.length
      ? <Empty>{vaidya
        ? `No reports yet. The family can add past lab tests, scans and prescriptions${name ? ` for ${name}` : ''}, or you can add them here.`
        : T(hi, 'No reports yet. Add old lab tests, scans, ECGs, prescriptions or discharge papers so the Vaidya sees the full picture.', 'अभी कोई रिपोर्ट नहीं। पुरानी लैब जाँच, स्कैन, ECG, पर्चे या डिस्चार्ज के कागज़ जोड़ें ताकि वैद्य पूरी तस्वीर देख सकें।')}</Empty>
      : <ul className="inv-list">{d.items.map((r) => <ReportRow key={r.id} r={r} hi={hi} patientId={patientId} canReview={d.can_review} onChanged={data.reload} />)}</ul>}
  </section>
}

export function InvestigationsPage({ hi, list, selected, selectedPatientId, setSelectedPatientId, header }) {
  const name = selected.full_name.split(' ')[0]
  return <>
    <WorkspaceHeader title={T(hi, 'Medical investigations', 'जाँच रिपोर्ट')} subtitle={T(hi, `Lab tests, scans, prescriptions and past reports for ${name}`, `${name} की लैब जाँच, स्कैन, पर्चे और पुरानी रिपोर्ट`)} {...header} />
    <PatientSelector patients={list} selectedPatientId={selectedPatientId} setSelectedPatientId={setSelectedPatientId} hi={hi} label={T(hi, 'Reports for', 'इस मरीज़ के लिए')} />
    <InvestigationsPanel key={selectedPatientId} patientId={selectedPatientId} hi={hi} name={name} />
  </>
}
