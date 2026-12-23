import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Check, FileDown, Loader2, MapPin, Plus, Printer, RefreshCw, Settings2, SlidersHorizontal, Users, Wallet } from 'lucide-react'
import { fmtDate, money, tripTotal } from '../lib/proposal'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import PageRenderer, { resolveSpec } from '../masters/PageRenderer'
import { uid, type Addon, type Master, type Trip, type TripData } from '../lib/types'

export default function TripEditor() {
  const { id } = useParams()
  const { profile } = useAuth()
  const [trip, setTrip] = useState<Trip | null>(null)
  const [masters, setMasters] = useState<Master[]>([])
  const [addons, setAddons] = useState<Addon[]>([])
  const [current, setCurrent] = useState(0)
  const [status, setStatus] = useState('')
  const [err, setErr] = useState('')
  const timer = useRef<number | undefined>(undefined)
  const [printAll, setPrintAll] = useState(false)
  const [details, setDetails] = useState(false)
  const [pageOpts, setPageOpts] = useState(false)
  // print the client-facing pages one after another, then return to the editor
  useEffect(() => {
    if (!printAll) return
    const done = () => setPrintAll(false)
    window.addEventListener('afterprint', done)
    const t = window.setTimeout(() => window.print(), 150)
    return () => { window.removeEventListener('afterprint', done); window.clearTimeout(t) }
  }, [printAll])

  useEffect(() => {
    (async () => {
      const [t, m, ad] = await Promise.all([
        supabase.from('trips').select('*').eq('id', id!).single(),
        supabase.from('masters').select('*').order('created_at'),
        supabase.from('addons').select('*').order('created_at'),
      ])
      setAddons((ad.data ?? []) as Addon[])
      if (t.error) setErr(t.error.message); else setTrip(t.data as Trip)
      setMasters((m.data ?? []) as Master[])
    })()
  }, [id])

  if (err) return <p className="error">{err}</p>
  if (!trip) return <p className="muted">Loading…</p>
  if (printAll) {
    const CLIENT = ['cover', 'summary', 'itinerary', 'terms']
    return (
      <div className="proposal">
        {trip.data.pages.map(p => {
          const m = masters.find(x => x.id === p.masterId)
          return m && CLIENT.includes(m.spec.layout) ? <PageRenderer key={p.id} trip={trip} page={p} master={m} canEdit={false} onData={() => {}} addons={addons} /> : null
        })}
      </div>
    )
  }
  const canEdit = trip.owner_id === profile!.id || profile!.role === 'admin'

  // debounced autosave
  const save = (next: Trip) => {
    setTrip(next); setStatus('Saving…')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(async () => {
      const { error } = await supabase.from('trips').update({
        title: next.title, destination: next.destination, start_date: next.start_date,
        end_date: next.end_date, budget: next.budget, team_visible: next.team_visible, data: next.data,
      }).eq('id', next.id)
      setStatus(error ? 'Save failed: ' + error.message : 'Saved')
    }, 700)
  }
  const setData = (data: TripData) => save({ ...trip, data })
  const travelers = trip.data.travelers ?? 1
  // re-price add-ons already in the itinerary from the current master rates
  const refreshRates = () => setData({ ...trip.data, days: trip.data.days.map(d => ({ ...d, items: d.items.map(i => ({ ...i,
    addons: (i.addons ?? []).map(l => { const m = addons.find(a => a.id === l.addonId); return m ? { ...l, name: m.name, rate: m.rate, unit: m.unit } : l }) })) })) })
  const pages = trip.data.pages
  const page = pages[Math.min(current, pages.length - 1)]
  const master = page && masters.find(m => m.id === page.masterId)

  const addPage = () => {
    if (!masters.length) return
    setData({ ...trip.data, pages: [...pages, { id: uid(), title: 'New page', masterId: masters[0].id, overrides: {} }] })
    setCurrent(pages.length)
  }
  const patchPage = (p: Partial<typeof page>) =>
    setData({ ...trip.data, pages: pages.map(x => (x.id === page.id ? { ...x, ...p } : x)) })

  const total = tripTotal(trip.data, travelers)
  const stCls = status.startsWith('Saving') ? 'saving' : status.startsWith('Save failed') ? 'fail' : ''

  return (
    <div>
      <Link to="/" className="back"><ArrowLeft size={16} />All trips</Link>
      <div className="editor-top">
        {canEdit
          ? <input className="title-input" value={trip.title} onChange={e => save({ ...trip, title: e.target.value })} aria-label="Trip title" />
          : <h1 style={{ flex: 1 }}>{trip.title} <span className="badge amber">View only</span></h1>}
        <div className="actions">
          {status && <span className={'status ' + stCls}>{stCls === 'saving' ? <Loader2 size={14} /> : stCls ? null : <Check size={14} />}{status}</span>}
          {canEdit && <button className="secondary" onClick={() => setDetails(!details)}><Settings2 size={16} />Trip details</button>}
          <button className="secondary" onClick={() => window.print()} title="Print the page you are viewing"><Printer size={16} />Print page</button>
          <button onClick={() => setPrintAll(true)} title="Cover, summary, itinerary and terms. Cost pages are left out."><FileDown size={16} />Client proposal PDF</button>
        </div>
      </div>

      <div className="chips">
        {trip.destination && <span className="chip-info"><MapPin size={14} />{trip.destination}</span>}
        {trip.start_date && <span className="chip-info"><CalendarDays size={14} />{fmtDate(trip.start_date)}{trip.end_date ? ' – ' + fmtDate(trip.end_date) : ''}</span>}
        <span className="chip-info"><Users size={14} />{travelers} traveler{travelers > 1 ? 's' : ''}</span>
        <span className="chip-info"><Wallet size={14} />{total > 0 ? money(total, trip.data.currency) : 'No price yet'}</span>
      </div>

      {canEdit && details && (
        <div className="card details">
          <label className="field">Destination<input value={trip.destination ?? ''} onChange={e => save({ ...trip, destination: e.target.value })} /></label>
          <label className="field">Start date<input type="date" value={trip.start_date ?? ''} onChange={e => save({ ...trip, start_date: e.target.value || null })} /></label>
          <label className="field">End date<input type="date" value={trip.end_date ?? ''} onChange={e => save({ ...trip, end_date: e.target.value || null })} /></label>
          <label className="field">Travelers<input type="number" min={1} value={travelers} onChange={e => setData({ ...trip.data, travelers: Math.max(1, +e.target.value || 1) })} /></label>
          <label className="field">Internal budget<input type="number" min={0} value={trip.budget || ''} onChange={e => save({ ...trip, budget: +e.target.value })} /></label>
          <label className="row" style={{ paddingBottom: 9 }}><input type="checkbox" checked={trip.team_visible} onChange={e => save({ ...trip, team_visible: e.target.checked })} />Share with team</label>
          <button className="secondary" onClick={refreshRates} title="Re-price add-ons already used here from the current master rates"><RefreshCw size={15} />Refresh add-on rates</button>
        </div>
      )}

      <div className="tabbar">
        {pages.map((p, i) => <button key={p.id} className={i === current ? 'tab on' : 'tab'} onClick={() => setCurrent(i)}>{p.title}</button>)}
        {canEdit && <button className="tab" onClick={addPage}><Plus size={15} />Page</button>}
        {canEdit && page && master && <button className="tab" style={{ marginLeft: 'auto' }} onClick={() => setPageOpts(!pageOpts)}><SlidersHorizontal size={15} />Page style</button>}
      </div>

      <div className="canvas">
        {page && master && canEdit && pageOpts && (
          <div className="page-settings" style={{ maxWidth: 860, margin: '0 auto 18px' }}>
            <label className="field">Page name<input value={page.title} onChange={e => patchPage({ title: e.target.value })} /></label>
            <label className="field">Master page<select value={page.masterId} onChange={e => patchPage({ masterId: e.target.value })}>
              {masters.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
            <label className="field" style={{ flex: 'none', minWidth: 0 }}>Accent<input type="color" value={resolveSpec(master, page).accent} onChange={e => patchPage({ overrides: { ...page.overrides, accent: e.target.value } })} /></label>
            <label className="row"><input type="checkbox" checked={resolveSpec(master, page).showHeader} onChange={e => patchPage({ overrides: { ...page.overrides, showHeader: e.target.checked } })} />Header</label>
            <label className="row"><input type="checkbox" checked={resolveSpec(master, page).showFooter} onChange={e => patchPage({ overrides: { ...page.overrides, showFooter: e.target.checked } })} />Footer</label>
            <button className="link" onClick={() => patchPage({ overrides: {} })}>Reset to master</button>
            <button className="link danger" onClick={() => { setData({ ...trip.data, pages: pages.filter(p => p.id !== page.id) }); setCurrent(0) }}>Delete page</button>
          </div>
        )}
        {page && master
          ? <PageRenderer trip={trip} page={page} master={master} canEdit={canEdit} onData={setData} addons={addons} />
          : <p className="muted" style={{ textAlign: 'center' }}>{pages.length ? 'Master page not found.' : 'No pages yet.'}</p>}
      </div>
    </div>
  )
}
