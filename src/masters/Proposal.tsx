import { useAgency } from '../auth/AgencyContext'
import { addDays, cleanTitle, fmtDate, fmtShort, money, tripTotal } from '../lib/proposal'
import { uid, type CancelRule, type Day, type Hotel, type PaymentStep, type Trip, type TripData } from '../lib/types'

interface P { trip: Trip; canEdit: boolean; onData: (d: TripData) => void; travelers: number }

const Band = ({ children }: { children: React.ReactNode }) => <h3 className="band">{children}</h3>

/** editable list of text bullets */
function StrList({ items, onChange, canEdit, ph }: { items: string[]; onChange: (v: string[]) => void; canEdit: boolean; ph: string }) {
  if (!canEdit) return items.length ? <ul>{items.map((t, i) => <li key={i}>{t}</li>)}</ul> : null
  return (
    <div>
      {items.map((t, i) => (
        <div className="row" key={i}>
          <input className="grow" value={t} placeholder={ph} onChange={e => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} />
          <button className="link danger" onClick={() => onChange(items.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}
      <button className="link" onClick={() => onChange([...items, ''])}>+ Add line</button>
    </div>
  )
}

/* ---------- Page 1: agency header, tour summary, hotels ---------- */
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
  const dates = trip.start_date && trip.end_date ? `${fmtDate(trip.start_date)} to ${fmtDate(trip.end_date)}` : ''
  const contact = [a.operator && `Tour Operator: ${a.operator}`, a.phone && `Phone: ${a.phone}`].filter(Boolean).join(' | ')

  const row = (label: string, key: keyof typeof s) => (
    <tr><td>{label}</td><td>{canEdit ? <input className="wide" value={s[key] ?? ''} onChange={e => setS({ [key]: e.target.value })} /> : s[key]}</td></tr>
  )

  return (
    <div className="doc">
      <div className="agency-head">
        {a.logo && <img src={a.logo} alt="" className="cover-logo" />}
        <h1>{a.name}</h1>
        {a.reg_no && <div>{a.reg_no}</div>}
        {contact && <div>{contact}</div>}
        {a.address && <div style={{ whiteSpace: 'pre-line' }}>{a.address}</div>}
        {a.email && <div>{[a.email, a.website].filter(Boolean).join(' · ')}</div>}
      </div>
      <h2 className="doc-title">{trip.title}</h2>

      <Band>Tour Summary</Band>
      <table className="kv"><tbody>
        <tr><td>Travel dates</td><td>{dates || <span className="muted">Set the trip dates above</span>}</td></tr>
        {row('Guests', 'guests')}{row('Room', 'room')}{row('Meal plan', 'meals')}{row('Transport', 'transport')}
        <tr><td><b>Total package cost</b></td><td><b>{money(total, cur)}</b>
          {canEdit && (
            <span className="inline-edit"> &nbsp;Fixed price:
              <input type="number" min={0} className="num" placeholder="auto" value={d.packagePrice || ''} onChange={e => onData({ ...d, packagePrice: +e.target.value })} />
              <input className="cur" value={cur} onChange={e => onData({ ...d, currency: e.target.value })} title="Currency label" />
              <small className="muted"> blank = activities + add-ons ({travelers} traveler{travelers > 1 ? 's' : ''})</small>
            </span>)}
        </td></tr>
      </tbody></table>

      {(hotels.length > 0 || canEdit) && <>
        <Band>Hotels</Band>
        <table className="grid-table">
          <thead><tr><th>Destination</th><th>Nights</th><th>Stay</th>{canEdit && <th />}</tr></thead>
          <tbody>{hotels.map(h => (
            <tr key={h.id}>
              {(['destination', 'nights', 'stay'] as const).map(k => (
                <td key={k}>{canEdit ? <input className="wide" value={h[k]} onChange={e => patchH(h.id, { [k]: e.target.value })} /> : h[k]}</td>))}
              {canEdit && <td><button className="link danger" onClick={() => setH(hotels.filter(x => x.id !== h.id))}>✕</button></td>}
            </tr>))}
          </tbody>
        </table>
        {canEdit && <button className="link" onClick={() => setH([...hotels, { id: uid(), destination: '', nights: '', stay: '' }])}>+ Add hotel</button>}
      </>}
    </div>
  )
}

/* ---------- Day-wise narrative ---------- */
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
      {d.days.map((day, n) => {
        const title = cleanTitle(day.label)
        const hs = day.highlights ?? []
        const setHs = (v: typeof hs) => patch(day.id, { highlights: v })
        return (
          <div key={day.id} className="day-doc">
            {canEdit ? (
              <div className="row band-edit">
                <b>Day {n + 1}</b>
                <input type="date" value={day.date} onChange={e => patch(day.id, { date: e.target.value })} />
                <input className="grow" placeholder="Day title, e.g. Arrival in Srinagar" value={title} onChange={e => patch(day.id, { label: e.target.value })} />
                <button className="link danger" onClick={() => setDays(d.days.filter(x => x.id !== day.id))}>Remove day</button>
              </div>
            ) : <Band>Day {n + 1}{day.date && ` · ${fmtShort(day.date)}`}{title && `: ${title}`}</Band>}

            {canEdit
              ? <textarea rows={2} className="wide" placeholder="Short description of the day" value={day.description ?? ''} onChange={e => patch(day.id, { description: e.target.value })} />
              : day.description && <p>{day.description}</p>}

            {canEdit ? <div>
              {hs.map(h => (
                <div className="row" key={h.id}>
                  <input placeholder="Place / topic" value={h.title} onChange={e => setHs(hs.map(x => (x.id === h.id ? { ...x, title: e.target.value } : x)))} />
                  <input className="grow" placeholder="Details" value={h.text} onChange={e => setHs(hs.map(x => (x.id === h.id ? { ...x, text: e.target.value } : x)))} />
                  <button className="link danger" onClick={() => setHs(hs.filter(x => x.id !== h.id))}>✕</button>
                </div>))}
              <button className="link" onClick={() => setHs([...hs, { id: uid(), title: '', text: '' }])}>+ Add highlight</button>
            </div> : hs.length > 0 && <ul>{hs.map(h => <li key={h.id}><b>{h.title}:</b> {h.text}</li>)}</ul>}

            {canEdit
              ? <label className="field">Overnight <input value={day.overnight ?? ''} onChange={e => patch(day.id, { overnight: e.target.value })} /></label>
              : day.overnight && <p><b>Overnight:</b> {day.overnight}</p>}
          </div>
        )
      })}
      {canEdit && <button onClick={addDay}>+ Add day</button>}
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
  const list = (title: string, key: 'inclusions' | 'exclusions' | 'paymentNotes' | 'cancellationNotes' | 'notes', ph: string) => {
    const items = d[key] ?? []
    if (!items.length && !canEdit) return null
    return <>{title && <Band>{title}</Band>}<StrList items={items} canEdit={canEdit} ph={ph} onChange={v => set({ [key]: v })} /></>
  }

  return (
    <div className="doc">
      {list('Inclusions', 'inclusions', 'e.g. 6 breakfasts and 6 dinners')}
      {list('Exclusions', 'exclusions', 'e.g. Airfare or train fare')}

      {(pay.length > 0 || canEdit) && <>
        <Band>Payment Terms</Band>
        {canEdit ? <div>
          {pay.map(p => (
            <div className="row" key={p.id}>
              <input type="number" min={0} max={100} className="num" value={p.percent} onChange={e => patchPay(p.id, { percent: +e.target.value })} />%
              <input className="grow" value={p.text} onChange={e => patchPay(p.id, { text: e.target.value })} />
              <label>days before arrival <input type="number" min={0} className="num" value={p.daysBefore ?? ''} onChange={e => patchPay(p.id, { daysBefore: e.target.value === '' ? undefined : +e.target.value })} /></label>
              <span className="muted">{money(total * p.percent / 100, cur)}</span>
              <button className="link danger" onClick={() => set({ payment: pay.filter(x => x.id !== p.id) })}>✕</button>
            </div>))}
          <button className="link" onClick={() => set({ payment: [...pay, { id: uid(), percent: 0, text: '' }] })}>+ Add payment step</button>
          <small className="muted"> Percentages total {pay.reduce((s, p) => s + p.percent, 0)}%</small>
        </div> : <ul>{pay.map(p => (
          <li key={p.id}>{p.percent}% ({money(total * p.percent / 100, cur)}) {p.text.replace(/\.$/, '')}
            {p.daysBefore != null && trip.start_date ? `, by ${fmtDate(addDays(trip.start_date, -p.daysBefore))}` : ''}.</li>))}</ul>}
        {list('', 'paymentNotes', 'e.g. Bookings are confirmed only after the advance is received.')}
      </>}

      {(canc.length > 0 || canEdit) && <>
        <Band>Cancellation Policy</Band>
        <table className="grid-table">
          <thead><tr><th>Notice before arrival</th><th>Cancellation charge</th>{canEdit && <th />}</tr></thead>
          <tbody>{canc.map(r => (
            <tr key={r.id}>
              <td>{canEdit
                ? <span className="row">from <input type="number" min={0} className="num" value={r.minDays} onChange={e => patchC(r.id, { minDays: +e.target.value })} /> to
                  <input type="number" min={0} className="num" placeholder="∞" value={r.maxDays ?? ''} onChange={e => patchC(r.id, { maxDays: e.target.value === '' ? undefined : +e.target.value })} /> days
                  <span className="muted">{cancelLabel(r, trip.start_date)}</span></span>
                : cancelLabel(r, trip.start_date)}</td>
              <td>{canEdit ? <><input type="number" min={0} max={100} className="num" value={r.charge} onChange={e => patchC(r.id, { charge: +e.target.value })} />%</> : `${r.charge}%`}</td>
              {canEdit && <td><button className="link danger" onClick={() => set({ cancellation: canc.filter(x => x.id !== r.id) })}>✕</button></td>}
            </tr>))}
          </tbody>
        </table>
        {canEdit && <button className="link" onClick={() => set({ cancellation: [...canc, { id: uid(), minDays: 0, charge: 0 }] })}>+ Add rule</button>}
        {list('', 'cancellationNotes', 'e.g. Refunds are processed within 15 working days.')}
      </>}

      {(d.notes?.length || canEdit) && <>
        <Band>{canEdit ? <input className="wide" placeholder="Notes heading, e.g. Winter Travel Notes" value={d.notesTitle ?? ''} onChange={e => set({ notesTitle: e.target.value })} /> : d.notesTitle || 'Travel Notes'}</Band>
        {list('', 'notes', 'e.g. Carry a valid photo ID.')}
      </>}

      {canEdit
        ? <input className="wide" placeholder="Closing line, e.g. Thank you for choosing us." value={d.closing ?? ''} onChange={e => set({ closing: e.target.value })} />
        : d.closing && <p className="closing">{d.closing}</p>}
    </div>
  )
}
