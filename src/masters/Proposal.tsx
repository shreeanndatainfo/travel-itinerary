import { BedDouble, CalendarDays, Car, Plus, Trash2, Users, Utensils, Wallet, X } from 'lucide-react'
import { useAgency } from '../auth/AgencyContext'
import { addDays, cleanTitle, fmtDate, fmtShort, money, tripTotal } from '../lib/proposal'
import { uid, type CancelRule, type Day, type Hotel, type PaymentStep, type Trip, type TripData } from '../lib/types'

interface P { trip: Trip; canEdit: boolean; onData: (d: TripData) => void; travelers: number }

const Sec = ({ children }: { children: React.ReactNode }) => <h3 className="sec">{children}</h3>
const Add = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) =>
  <button className="link" onClick={onClick}><Plus size={15} />{children}</button>

/** editable list of text lines; read-only renders as styled bullets */
function Lines({ items, onChange, canEdit, ph, kind }: { items: string[]; onChange: (v: string[]) => void; canEdit: boolean; ph: string; kind: 'inc' | 'exc' | 'dot' }) {
  if (!canEdit) return items.length ? <ul className={'checks ' + kind}>{items.map((t, i) => <li key={i}>{t}</li>)}</ul> : null
  return (
    <div className="edit-box">
      {items.map((t, i) => (
        <div className="row" key={i}>
          <input className="grow" value={t} placeholder={ph} onChange={e => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} />
          <button className="link danger icon" onClick={() => onChange(items.filter((_, j) => j !== i))}><X size={16} /></button>
        </div>
      ))}
      <div><Add onClick={() => onChange([...items, ''])}>Add line</Add></div>
    </div>
  )
}

/* ---------- Page 1: letterhead, hero, key facts, hotels ---------- */
export function SummaryPage({ trip, canEdit, onData, travelers }: P) {
  const { agency: a } = useAgency()
  const d = trip.data
  const s = d.summary ?? {}
  const cur = d.currency || 'Rs'
  const setS = (p: Partial<typeof s>) => onData({ ...d, summary: { ...s, ...p } })
  const hotels = d.hotels ?? []
  const setH = (v: Hotel[]) => onData({ ...d, hotels: v })
  const patchH = (id: string, p: Partial<Hotel>) => setH(hotels.map(h => (h.id === id ? { ...h, ...p } : h)))
  const total = tripTotal(d, travelers)
  const nights = trip.start_date && trip.end_date ? Math.max(0, Math.round((Date.parse(trip.end_date) - Date.parse(trip.start_date)) / 864e5)) : 0
  const dates = trip.start_date && trip.end_date ? `${fmtDate(trip.start_date)} to ${fmtDate(trip.end_date)}` : ''
  const contact = [a.operator && `Tour Operator: ${a.operator}`, a.phone && `Phone: ${a.phone}`].filter(Boolean).join('  |  ')

  const fact = (icon: React.ReactNode, label: string, key: keyof typeof s) => (
    <div className="fact"><span className="ico">{icon}</span><div><small>{label}</small>
      {canEdit ? <input className="wide" value={s[key] ?? ''} onChange={e => setS({ [key]: e.target.value })} /> : <b>{s[key] || '—'}</b>}</div></div>
  )

  return (
    <div className="doc">
      <header className="letterhead">
        {a.logo && <img src={a.logo} alt="" />}
        <div>
          <h1>{a.name}</h1>
          {a.reg_no && <p>{a.reg_no}</p>}
          {contact && <p>{contact}</p>}
          {a.address && <p style={{ whiteSpace: 'pre-line' }}>{a.address}</p>}
          {(a.email || a.website) && <p>{[a.email, a.website].filter(Boolean).join('  ·  ')}</p>}
        </div>
      </header>

      <div className="hero">
        <small>Travel proposal</small>
        <h2>{trip.title}</h2>
        <p>{[trip.destination, nights > 0 && `${nights} Nights / ${nights + 1} Days`].filter(Boolean).join('  ·  ')}</p>
      </div>

      <div className="facts">
        <div className="fact"><span className="ico"><CalendarDays size={18} /></span><div><small>Travel dates</small><b>{dates || <span className="muted">Set dates in Trip details</span>}</b></div></div>
        {fact(<Users size={18} />, 'Guests', 'guests')}
        {fact(<BedDouble size={18} />, 'Room', 'room')}
        {fact(<Utensils size={18} />, 'Meal plan', 'meals')}
        {fact(<Car size={18} />, 'Transport', 'transport')}
        <div className="fact price-fact"><span className="ico"><Wallet size={18} /></span><div><small>Total package cost</small><b>{money(total, cur)}</b>
          {canEdit && (
            <div className="row" style={{ marginTop: 8, fontSize: '.8rem' }}>
              <span className="muted">Fixed quote</span>
              <input type="number" min={0} className="num" placeholder="auto" value={d.packagePrice || ''} onChange={e => onData({ ...d, packagePrice: +e.target.value })} />
              <input className="cur" value={cur} onChange={e => onData({ ...d, currency: e.target.value })} title="Currency label" />
              <span className="muted">Leave blank to use activities + add-ons for {travelers} traveler{travelers > 1 ? 's' : ''}.</span>
            </div>)}
        </div></div>
      </div>

      {(hotels.length > 0 || canEdit) && <>
        <Sec>Hotels</Sec>
        <table className="grid-table">
          <thead><tr><th>Destination</th><th>Nights</th><th>Stay</th>{canEdit && <th />}</tr></thead>
          <tbody>{hotels.map(h => (
            <tr key={h.id}>
              {(['destination', 'nights', 'stay'] as const).map(k => (
                <td key={k}>{canEdit ? <input className="wide" value={h[k]} onChange={e => patchH(h.id, { [k]: e.target.value })} /> : h[k]}</td>))}
              {canEdit && <td><button className="link danger icon" onClick={() => setH(hotels.filter(x => x.id !== h.id))}><Trash2 size={15} /></button></td>}
            </tr>))}
          </tbody>
        </table>
        {canEdit && <Add onClick={() => setH([...hotels, { id: uid(), destination: '', nights: '', stay: '' }])}>Add hotel</Add>}
      </>}
    </div>
  )
}

/* ---------- Day-wise timeline ---------- */
export function ItineraryPage({ trip, canEdit, onData }: P) {
  const d = trip.data
  const setDays = (days: Day[]) => onData({ ...d, days })
  const patch = (id: string, p: Partial<Day>) => setDays(d.days.map(x => (x.id === id ? { ...x, ...p } : x)))
  const addDay = () => {
    const last = d.days[d.days.length - 1]?.date || trip.start_date
    const date = last ? (d.days.length ? addDays(last, 1) : last) : ''
    setDays([...d.days, { id: uid(), date, label: '', description: '', highlights: [], overnight: '', items: [] }])
  }

  return (
    <div className="doc">
      <div className="timeline">
        {d.days.map((day, n) => {
          const title = cleanTitle(day.label)
          const hs = day.highlights ?? []
          const setHs = (v: typeof hs) => patch(day.id, { highlights: v })
          return (
            <div key={day.id} className="tl-item">
              <div className="tl-marker"><small>Day</small><b>{n + 1}</b></div>
              <div className="tl-body">
                {canEdit ? (
                  <div className="edit-box">
                    <div className="row">
                      <input type="date" value={day.date} onChange={e => patch(day.id, { date: e.target.value })} />
                      <input className="grow" placeholder="Day title, e.g. Arrival in Srinagar" style={{ fontWeight: 700 }} value={title} onChange={e => patch(day.id, { label: e.target.value })} />
                      <button className="link danger icon" title="Remove day" onClick={() => setDays(d.days.filter(x => x.id !== day.id))}><Trash2 size={16} /></button>
                    </div>
                    <textarea rows={2} placeholder="Short description of the day" value={day.description ?? ''} onChange={e => patch(day.id, { description: e.target.value })} />
                    {hs.map(h => (
                      <div className="row" key={h.id}>
                        <input placeholder="Place / topic" value={h.title} onChange={e => setHs(hs.map(x => (x.id === h.id ? { ...x, title: e.target.value } : x)))} />
                        <input className="grow" placeholder="Details" value={h.text} onChange={e => setHs(hs.map(x => (x.id === h.id ? { ...x, text: e.target.value } : x)))} />
                        <button className="link danger icon" onClick={() => setHs(hs.filter(x => x.id !== h.id))}><X size={16} /></button>
                      </div>))}
                    <div><Add onClick={() => setHs([...hs, { id: uid(), title: '', text: '' }])}>Add highlight</Add></div>
                    <label className="field">Overnight stay<input value={day.overnight ?? ''} onChange={e => patch(day.id, { overnight: e.target.value })} /></label>
                  </div>
                ) : <>
                  {day.date && <div className="tl-date">{fmtShort(day.date)}</div>}
                  <h4>{title || `Day ${n + 1}`}</h4>
                  {day.description && <p>{day.description}</p>}
                  {hs.length > 0 && <ul className="hl">{hs.map(h => <li key={h.id}><b>{h.title}:</b> {h.text}</li>)}</ul>}
                  {day.overnight && <span className="stay"><BedDouble size={14} />Overnight: {day.overnight}</span>}
                </>}
              </div>
            </div>
          )
        })}
      </div>
      {canEdit && <button onClick={addDay}><Plus size={16} />Add day</button>}
      {!d.days.length && !canEdit && <p className="muted">No days planned yet.</p>}
    </div>
  )
}

/* ---------- Inclusions, exclusions, payment, cancellation, notes ---------- */
const cancelLabel = (r: CancelRule, start?: string | null) => {
  const dt = (n: number) => (start ? fmtDate(addDays(start, -n)) : '')
  if (r.maxDays == null) return `${r.minDays} days or more${start ? ` (up to ${dt(r.minDays)})` : ''}`
  if (r.minDays === 0) return `Less than ${r.maxDays + 1} days or no-show`
  return `${r.minDays} to ${r.maxDays} days${start ? ` (${dt(r.maxDays)} to ${dt(r.minDays)})` : ''}`
}

export function TermsPage({ trip, canEdit, onData, travelers }: P) {
  const d = trip.data
  const cur = d.currency || 'Rs'
  const total = tripTotal(d, travelers)
  const set = (p: Partial<TripData>) => onData({ ...d, ...p })
  const pay = d.payment ?? [], canc = d.cancellation ?? []
  const patchPay = (id: string, p: Partial<PaymentStep>) => set({ payment: pay.map(x => (x.id === id ? { ...x, ...p } : x)) })
  const patchC = (id: string, p: Partial<CancelRule>) => set({ cancellation: canc.map(x => (x.id === id ? { ...x, ...p } : x)) })
  const list = (title: string, key: 'inclusions' | 'exclusions' | 'paymentNotes' | 'cancellationNotes' | 'notes', ph: string, kind: 'inc' | 'exc' | 'dot') => {
    const items = d[key] ?? []
    if (!items.length && !canEdit) return null
    return <>{title && <Sec>{title}</Sec>}<Lines kind={kind} items={items} canEdit={canEdit} ph={ph} onChange={v => set({ [key]: v })} /></>
  }

  return (
    <div className="doc">
      {list('Inclusions', 'inclusions', 'e.g. 6 breakfasts and 6 dinners', 'inc')}
      {list('Exclusions', 'exclusions', 'e.g. Airfare or train fare', 'exc')}

      {(pay.length > 0 || canEdit) && <>
        <Sec>Payment Terms</Sec>
        <div className="pay">
          {pay.map(p => {
            const due = p.daysBefore != null && trip.start_date ? `by ${fmtDate(addDays(trip.start_date, -p.daysBefore))}` : ''
            return canEdit ? (
              <div className="row" key={p.id}>
                <input type="number" min={0} max={100} className="num" value={p.percent} onChange={e => patchPay(p.id, { percent: +e.target.value })} />%
                <input className="grow" value={p.text} onChange={e => patchPay(p.id, { text: e.target.value })} />
                <label className="row">days before arrival <input type="number" min={0} className="num" value={p.daysBefore ?? ''} onChange={e => patchPay(p.id, { daysBefore: e.target.value === '' ? undefined : +e.target.value })} /></label>
                <span className="muted">{money(total * p.percent / 100, cur)}</span>
                <button className="link danger icon" onClick={() => set({ payment: pay.filter(x => x.id !== p.id) })}><X size={16} /></button>
              </div>
            ) : (
              <div className="pay-step" key={p.id}>
                <span className="pct">{p.percent}%</span>
                <div>{p.text.replace(/\.$/, '')}{due && <small>Due {due}</small>}</div>
                <span className="amt">{money(total * p.percent / 100, cur)}</span>
              </div>
            )
          })}
        </div>
        {canEdit && <div><Add onClick={() => set({ payment: [...pay, { id: uid(), percent: 0, text: '' }] })}>Add payment step</Add>
          <small className="muted"> Percentages total {pay.reduce((s, p) => s + p.percent, 0)}%</small></div>}
        {list('', 'paymentNotes', 'e.g. Bookings are confirmed only after the advance is received.', 'dot')}
      </>}

      {(canc.length > 0 || canEdit) && <>
        <Sec>Cancellation Policy</Sec>
        <table className="grid-table">
          <thead><tr><th>Notice before arrival</th><th>Charge</th>{canEdit && <th />}</tr></thead>
          <tbody>{canc.map(r => (
            <tr key={r.id}>
              <td>{canEdit
                ? <span className="row">from <input type="number" min={0} className="num" value={r.minDays} onChange={e => patchC(r.id, { minDays: +e.target.value })} /> to
                  <input type="number" min={0} className="num" placeholder="∞" value={r.maxDays ?? ''} onChange={e => patchC(r.id, { maxDays: e.target.value === '' ? undefined : +e.target.value })} /> days
                  <span className="muted">{cancelLabel(r, trip.start_date)}</span></span>
                : cancelLabel(r, trip.start_date)}</td>
              <td>{canEdit ? <><input type="number" min={0} max={100} className="num" value={r.charge} onChange={e => patchC(r.id, { charge: +e.target.value })} />%</> : <b>{r.charge}%</b>}</td>
              {canEdit && <td><button className="link danger icon" onClick={() => set({ cancellation: canc.filter(x => x.id !== r.id) })}><Trash2 size={15} /></button></td>}
            </tr>))}
          </tbody>
        </table>
        {canEdit && <Add onClick={() => set({ cancellation: [...canc, { id: uid(), minDays: 0, charge: 0 }] })}>Add rule</Add>}
        {list('', 'cancellationNotes', 'e.g. Refunds are processed within 15 working days.', 'dot')}
      </>}

      {(d.notes?.length || canEdit) && <>
        <Sec>{canEdit ? <input className="wide" placeholder="Notes heading, e.g. Winter Travel Notes" value={d.notesTitle ?? ''} onChange={e => set({ notesTitle: e.target.value })} /> : d.notesTitle || 'Travel Notes'}</Sec>
        {list('', 'notes', 'e.g. Carry a valid photo ID.', 'dot')}
      </>}

      {canEdit
        ? <input className="wide" style={{ marginTop: 20 }} placeholder="Closing line, e.g. Thank you for choosing us." value={d.closing ?? ''} onChange={e => set({ closing: e.target.value })} />
        : d.closing && <p className="closing">{d.closing}</p>}
    </div>
  )
}
