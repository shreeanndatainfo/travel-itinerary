import { useRef, useState } from 'react'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import { useAgency } from '../auth/AgencyContext'
import { ItineraryPage, SummaryPage, TermsPage } from './Proposal'
import { cleanTitle, fmtDate } from '../lib/proposal'
import { addonTotal, dayTotal, itemTotal, lineTotal } from '../lib/pricing'
import { uid, type Addon, type Day, type Item, type Master, type MasterSpec, type Page, type Trip, type TripData } from '../lib/types'

// default marker icons (bundlers break Leaflet's auto-detection)
const icon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41],
})

interface Props {
  trip: Trip
  page: Page
  master: Master
  canEdit: boolean
  onData: (d: TripData) => void
  addons: Addon[]
}

/** Resolution order: page overrides -> master spec. */
export const resolveSpec = (master: Master, page: Page): MasterSpec => ({ ...master.spec, ...page.overrides })

export default function PageRenderer({ trip, page, master, canEdit, onData, addons }: Props) {
  const spec = resolveSpec(master, page)
  const { agency } = useAgency()
  const data = trip.data
  const setDays = (days: Day[]) => onData({ ...data, days })

  return (
    <section className="sheet" style={{ fontFamily: spec.font === 'system-ui, sans-serif' ? undefined : spec.font, ['--accent' as string]: spec.accent }}>
      {spec.showHeader && (
        <header className="sheet-head">
          <span className="brand">{agency.logo && <img src={agency.logo} alt="" style={{ height: 28 }} />}{agency.name} · {trip.title}</span>
          <strong>{page.title}</strong>
        </header>
      )}
      <div className="sheet-body">
        {spec.layout === 'cover' && <Cover trip={trip} />}
        {spec.layout === 'planner' && <Planner days={data.days} canEdit={canEdit} setDays={setDays} trip={trip} addons={addons} travelers={data.travelers ?? 1} />}
        {spec.layout === 'summary' && <SummaryPage trip={trip} canEdit={canEdit} onData={onData} travelers={data.travelers ?? 1} />}
        {spec.layout === 'itinerary' && <ItineraryPage trip={trip} canEdit={canEdit} onData={onData} travelers={data.travelers ?? 1} />}
        {spec.layout === 'terms' && <TermsPage trip={trip} canEdit={canEdit} onData={onData} travelers={data.travelers ?? 1} />}
        {spec.layout === 'map' && <MapPage days={data.days} />}
        {spec.layout === 'budget' && <Budget days={data.days} budget={trip.budget} travelers={data.travelers ?? 1} />}
      </div>
      {spec.showFooter && <footer className="sheet-foot"><span>{[trip.destination, trip.start_date && trip.end_date && `${fmtDate(trip.start_date)} to ${fmtDate(trip.end_date)}`].filter(Boolean).join(' · ')}</span><span>{[agency.phone, agency.email, agency.website].filter(Boolean).join(' · ')}</span></footer>}
    </section>
  )
}

function Cover({ trip }: { trip: Trip }) {
  const { agency: a } = useAgency()
  return (
    <div className="cover">
      {a.logo && <img src={a.logo} alt="" className="cover-logo" />}
      <h3 className="muted">{a.name}</h3>{a.tagline && <p className="muted"><em>{a.tagline}</em></p>}
      <h1>{trip.title}</h1>
      <h2>{trip.destination}</h2>
      <p>{trip.start_date} → {trip.end_date}</p>
      <p className="muted" style={{ whiteSpace: 'pre-line' }}>{[a.address, [a.phone, a.email, a.website].filter(Boolean).join(' · '), a.tax_id && 'Reg. ' + a.tax_id].filter(Boolean).join('\n')}</p>
    </div>
  )
}

function Planner({ days, canEdit, setDays, trip, addons, travelers }: { days: Day[]; canEdit: boolean; setDays: (d: Day[]) => void; trip: Trip; addons: Addon[]; travelers: number }) {
  const patchDay = (id: string, p: Partial<Day>) => setDays(days.map(d => (d.id === id ? { ...d, ...p } : d)))
  const patchItem = (day: Day, id: string, p: Partial<Item>) =>
    patchDay(day.id, { items: day.items.map(i => (i.id === id ? { ...i, ...p } : i)) })
  const drag = useRef<{ day: string; item: string } | null>(null)
  // move the dragged activity before 'beforeId' (or to the end) in target day; works across days
  const drop = (toDay: string, beforeId?: string) => {
    const d = drag.current; drag.current = null
    if (!d || d.item === beforeId) return
    const moving = days.find(x => x.id === d.day)?.items.find(i => i.id === d.item)
    if (!moving) return
    setDays(days.map(day => {
      const items = day.items.filter(i => i.id !== d.item)
      if (day.id !== toDay) return { ...day, items }
      const at = beforeId ? items.findIndex(i => i.id === beforeId) : items.length
      items.splice(at < 0 ? items.length : at, 0, moving)
      return { ...day, items }
    }))
  }
  const addDay = () =>
    setDays([...days, { id: uid(), date: nextDate(days, trip.start_date), label: '', items: [] }])

  return (
    <div>
      {days.map(day => (
        <div className="day" key={day.id} onDragOver={e => canEdit && e.preventDefault()} onDrop={() => canEdit && drop(day.id)}>
          <div className="day-head">
            {canEdit ? (
              <>
                <input placeholder="Day title" value={cleanTitle(day.label)} onChange={e => patchDay(day.id, { label: e.target.value })} />
                <input type="date" value={day.date} onChange={e => patchDay(day.id, { date: e.target.value })} />
                <button className="link danger" onClick={() => setDays(days.filter(d => d.id !== day.id))}>Remove day</button>
              </>
            ) : <h3>{cleanTitle(day.label) || 'Day'} <small>{day.date}</small></h3>}
          </div>
          {day.items.map(item => (
            <ItemRow key={item.id} item={item} canEdit={canEdit} addons={addons} travelers={travelers}
              onDragStart={() => { drag.current = { day: day.id, item: item.id } }}
              onDropOn={() => drop(day.id, item.id)}
              onChange={p => patchItem(day, item.id, p)}
              onRemove={() => patchDay(day.id, { items: day.items.filter(i => i.id !== item.id) })} />
          ))}
          {canEdit && (
            <button className="link" onClick={() =>
              patchDay(day.id, { items: [...day.items, { id: uid(), time: '09:00', title: '', place: '', cost: 0, notes: '' }] })}>
              + Add activity
            </button>
          )}
        </div>
      ))}
      {canEdit && <button onClick={addDay}>+ Add day</button>}
      {!days.length && !canEdit && <p className="muted">No days planned yet.</p>}
    </div>
  )
}

function ItemRow({ item, canEdit, onChange, onRemove, onDragStart, onDropOn, addons, travelers }: {
  addons: Addon[]; travelers: number;
  item: Item; canEdit: boolean; onDragStart: () => void; onDropOn: () => void; onChange: (p: Partial<Item>) => void; onRemove: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  if (!canEdit) {
    return (
      <div className="item ro">
        <b>{item.time}</b> <span>{item.title}</span>
        {item.place && <em> @ {item.place}</em>} {itemTotal(item, travelers) > 0 && <span className="muted"> · {itemTotal(item, travelers).toFixed(2)}</span>}
        {(item.addons ?? []).length > 0 && <div className="muted">Add-ons: {(item.addons ?? []).map(a => a.name + (a.qty > 1 ? ' ×' + a.qty : '')).join(', ')}</div>}
        {item.notes && <div className="muted">{item.notes}</div>}
      </div>
    )
  }
  // Nominatim (OpenStreetMap) free geocoder – one request per click, per its usage policy
  const locate = async () => {
    if (!item.place) return
    setBusy(true); setMsg('')
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(item.place)}`)
      const j = await r.json()
      if (j[0]) { onChange({ lat: +j[0].lat, lng: +j[0].lon }); setMsg('Located') } else setMsg('Not found')
    } catch { setMsg('Lookup failed') }
    setBusy(false)
  }
  return (
    <div className="item" onDragOver={e => e.preventDefault()} onDrop={e => { e.stopPropagation(); onDropOn() }}>
      <span className="drag" draggable onDragStart={onDragStart} title="Drag to reorder or move to another day">⠿</span>
      <input type="time" value={item.time} onChange={e => onChange({ time: e.target.value })} />
      <input placeholder="Activity" value={item.title} onChange={e => onChange({ title: e.target.value })} />
      <input placeholder="Place" value={item.place} onChange={e => onChange({ place: e.target.value })} />
      <button className="link" disabled={busy} onClick={locate}>📍</button>
      <input type="number" min={0} className="num" placeholder="Cost" value={item.cost || ''} onChange={e => onChange({ cost: +e.target.value })} />
      <input placeholder="Notes" value={item.notes} onChange={e => onChange({ notes: e.target.value })} />
      <button className="link danger" onClick={onRemove}>✕</button>
      <div className="addons">
        {(item.addons ?? []).map(l => (
          <span className="chip" key={l.addonId}>
            {l.name} <input type="number" min={1} className="qty" value={l.qty} onChange={e => onChange({ addons: (item.addons ?? []).map(x => x.addonId === l.addonId ? { ...x, qty: Math.max(1, +e.target.value || 1) } : x) })} />
            = {lineTotal(l, travelers).toFixed(2)}
            <button className="link danger" onClick={() => onChange({ addons: (item.addons ?? []).filter(x => x.addonId !== l.addonId) })}>✕</button>
          </span>
        ))}
        <select value="" onChange={e => {
          const a = addons.find(x => x.id === e.target.value); if (!a) return
          onChange({ addons: [...(item.addons ?? []), { addonId: a.id, name: a.name, rate: a.rate, unit: a.unit, qty: 1 }] })
        }}>
          <option value="">+ Add-on…</option>
          {addons.filter(a => a.active && !(item.addons ?? []).some(x => x.addonId === a.id)).map(a => <option key={a.id} value={a.id}>{a.name} ({a.rate}{a.unit === 'per_person' ? ' /person' : ''})</option>)}
        </select>
        <b className="total">Total {itemTotal(item, travelers).toFixed(2)}</b>
      </div>
      {msg && <small className="muted">{msg}</small>}
    </div>
  )
}

function nextDate(days: Day[], start: string | null) {
  const last = days[days.length - 1]?.date || start
  if (!last) return ''
  const d = new Date(last + 'T00:00:00')
  if (days.length) d.setDate(d.getDate() + 1)
  return d.toISOString().slice(0, 10)
}

function Fit({ pts }: { pts: [number, number][] }) {
  const map = useMap()
  if (pts.length) map.fitBounds(pts, { padding: [30, 30], maxZoom: 14 })
  return null
}

function MapPage({ days }: { days: Day[] }) {
  const items = days.flatMap(d => d.items.filter(i => i.lat != null && i.lng != null).map(i => ({ ...i, day: cleanTitle(d.label) || d.date })))
  const pts = items.map(i => [i.lat!, i.lng!] as [number, number])
  return (
    <div>
      <MapContainer center={[20, 0]} zoom={2} style={{ height: 380 }}>
        <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Fit pts={pts} />
        {items.map(i => (
          <Marker key={i.id} position={[i.lat!, i.lng!]} icon={icon}>
            <Popup><b>{i.title || i.place}</b><br />{i.day} · {i.time}</Popup>
          </Marker>
        ))}
      </MapContainer>
      {!items.length && <p className="muted">Use the 📍 button on an activity in a Day Planner page to place it on the map.</p>}
    </div>
  )
}

function Budget({ days, budget, travelers }: { days: Day[]; budget: number; travelers: number }) {
  const rows = days.map((d, n) => ({ label: `Day ${n + 1}${cleanTitle(d.label) ? ' · ' + cleanTitle(d.label) : ''}`, total: dayTotal(d, travelers) }))
  const spent = rows.reduce((s, r) => s + r.total, 0)
  const extras = days.reduce((s, d) => s + d.items.reduce((t, i) => t + addonTotal(i, travelers), 0), 0)
  const pct = budget > 0 ? Math.min(100, (spent / budget) * 100) : 0
  return (
    <div>
      <table>
        <tbody>
          {rows.map(r => <tr key={r.label + r.total}><td>{r.label}</td><td className="r">{r.total.toFixed(2)}</td></tr>)}
          <tr><td className="muted">of which add-ons ({travelers} traveler{travelers > 1 ? 's' : ''})</td><td className="r muted">{extras.toFixed(2)}</td></tr>
          <tr><th>Spent</th><th className="r">{spent.toFixed(2)}</th></tr>
          <tr><th>Budget</th><th className="r">{budget.toFixed(2)}</th></tr>
          <tr><th>Remaining</th><th className="r" style={{ color: budget - spent < 0 ? '#dc2626' : undefined }}>{(budget - spent).toFixed(2)}</th></tr>
        </tbody>
      </table>
      <div className="bar"><div style={{ width: pct + '%' }} /></div>
    </div>
  )
}
