/* "Add from protocol": the Vaidya builds a care plan from the clinic's protocol (core medicines, in-stock alternatives
   when one is out, add-ons by what they're for). Tapping adds a line to the plan; the Vaidya writes dose and timing.
   Labels are shown in English and Hindi together. */
import { api } from './api'
import { useLoad } from './hooks'
import { ErrorNote, Icon, Skeleton } from './ui'

const both = (en, hi) => <>{en}<span className="pr-hi"> · {hi}</span></>

function Item({ it, added, onAdd, highlight }) {
  const isAdded = added.has(it.id)
  return <button type="button" className={`pr-item ${isAdded ? 'is-added' : ''} ${highlight ? 'is-swap' : ''}`} onClick={() => onAdd(it)} disabled={isAdded}
    aria-label={`Add ${it.name}`}>
    <span className="pr-name"><strong>{it.name}</strong> <span className="pr-hi">{it.name_hi}</span>{it.botanical && <small>{it.botanical}</small>}</span>
    {isAdded ? <span className="pr-tag added"><Icon name="check" size={14} />{both('Added', 'जोड़ा गया')}</span>
      : <span className={`pr-tag ${it.in_stock ? 'in' : 'out'}`}>{it.in_stock ? both('In stock', 'उपलब्ध') : both('Out of stock', 'उपलब्ध नहीं')}</span>}
  </button>
}

export function ProtocolPicker({ added, onAdd, onClose }) {
  const data = useLoad(() => api.protocols(), 'protocols')
  const p = data.data?.protocols?.[0]
  if (data.error) return <div className="pr-panel"><ErrorNote error={data.error} onRetry={data.reload} /></div>
  if (!p) return <div className="pr-panel"><Skeleton variant="panel" /></div>
  const core = p.groups.filter((g) => g.role === 'core')
  const addons = p.groups.filter((g) => g.role !== 'core')
  const byId = Object.fromEntries(p.groups.flatMap((g) => g.items).map((i) => [i.id, i]))
  return <div className="pr-panel" role="region" aria-label="Clinic protocol">
    <div className="pr-head">
      <div><span className="eyebrow">{both('Clinic protocol', 'क्लिनिक प्रोटोकॉल')}</span>
        <h3>{p.condition_en} protocol: {p.clinic}</h3>
        <p className="pr-sub">{p.condition_hi} प्रोटोकॉल · {both('Tap to add. You write the dose and timing; Suraksha checks every item.', 'जोड़ने के लिए टैप करें। मात्रा और समय आप लिखें; सुरक्षा हर औषधि की जाँच करती है।')}</p></div>
      <button type="button" className="text-btn" onClick={onClose}>{both('Close', 'बंद करें')}</button>
    </div>

    {core.map((g) => <section className="pr-group pr-core" key={g.key}>
      <h4>{both('Core', 'मुख्य औषधियाँ')} <small>{g.name_en} · {g.name_hi} · {both(`for ${g.for_en}`, `${g.for_hi} के लिए`)}</small></h4>
      <div className="pr-items">{g.items.map((it) => <div className="pr-core-item" key={it.id}>
        <Item it={it} added={added} onAdd={onAdd} />
        {!it.in_stock && it.alternatives.length > 0 && <div className="pr-swaps">
          <span className="pr-swap-label"><Icon name="chevron" size={14} />{both('Use instead', 'इसकी जगह')}</span>
          {byId[it.alternatives[0]] && <Item it={byId[it.alternatives[0]]} added={added} onAdd={onAdd} highlight />}
          {!it.swap && it.alternatives.length > 1 && <small className="pr-swap-more">{both(`or any in-stock ${g.name_en} herb above`, `या ऊपर की कोई भी उपलब्ध ${g.name_hi} औषधि`)}</small>}
        </div>}
      </div>)}</div>
    </section>)}

    <section className="pr-group">
      <h4>{both('Add-ons', 'अतिरिक्त औषधियाँ')} <small>{both('chosen by symptom, Prakriti and stage', 'लक्षण, प्रकृति और अवस्था के अनुसार')}</small></h4>
      {addons.map((g) => <div className="pr-addon" key={g.key}>
        <div className="pr-addon-head"><strong>{g.name_en}</strong> <span className="pr-hi">{g.name_hi}</span>
          <span className="pr-for">{both(`for ${g.for_en}`, `${g.for_hi} के लिए`)}</span></div>
        <div className="pr-items">{g.items.map((it) => <Item key={it.id} it={it} added={added} onAdd={onAdd} />)}</div>
      </div>)}
    </section>
    <p className="pr-source">From the clinic's list ({p.source}). Stock is set by the clinic.</p>
  </div>
}
