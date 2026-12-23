import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarDays, Compass, FileText, Globe2, MapPin, Moon, Plus, Search, Share2, Sparkles, Trash2, Users } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import { newRef } from '../lib/catalog'
import { defaultTerms, makePages, PAGE_SET, sampleKashmir } from '../lib/templates'
import { fmtDate, money, tripTotal } from '../lib/proposal'
import type { Master, Trip } from '../lib/types'

const GRADS = ['#1d4ed8,#0d9488', '#7c3aed,#2563eb', '#be185d,#f97316', '#0f766e,#65a30d', '#0369a1,#6366f1', '#b45309,#dc2626']
const grad = (s: string) => `linear-gradient(135deg,${GRADS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % GRADS.length]})`
const nights = (t: Trip) => t.start_date && t.end_date ? Math.max(0, Math.round((Date.parse(t.end_date) - Date.parse(t.start_date)) / 864e5)) : 0

export default function Dashboard() {
  const { profile } = useAuth()
  const nav = useNavigate()
  const [trips, setTrips] = useState<Trip[]>([])
  const [loaded, setLoaded] = useState(false)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'mine' | 'shared'>('all')
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'' | 'proposal' | 'guided'>('')
  const [f, setF] = useState({ title: '', dest: '', start: '', end: '', pax: 2 })

  const load = async () => {
    const { data, error } = await supabase.from('trips').select('*').order('updated_at', { ascending: false })
    if (error) setErr(error.message); else setTrips(data as Trip[])
    setLoaded(true)
  }
  useEffect(() => { load() }, [])

  const masters = async () => ((await supabase.from('masters').select('*').order('created_at')).data ?? []) as Master[]

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    const { data, error } = await supabase.from('trips').insert({
      owner_id: profile!.id, title: f.title, destination: f.dest, start_date: f.start || null, end_date: f.end || null,
      data: { pages: makePages(await masters(), PAGE_SET), days: [], hotels: [], ...defaultTerms() },
    }).select().single()
    if (error) setErr(error.message); else nav(`/trip/${(data as Trip).id}`)
  }
  const createGuided = async (e: React.FormEvent) => {
    e.preventDefault()
    const plan = { ref: newRef(), status: 'draft' as const, destinationId: '', destination: '', country: '', templateId: '', template: '', days: [] }
    const { data, error } = await supabase.from('trips').insert({
      owner_id: profile!.id, title: f.title, destination: '', start_date: f.start || null, end_date: null,
      data: { pages: [], days: [], travelers: f.pax, plan },
    }).select().single()
    if (error) setErr(error.message); else nav(`/plan/${(data as Trip).id}`)
  }
  const createSample = async () => {
    const { data, error } = await supabase.from('trips').insert({ owner_id: profile!.id, ...sampleKashmir(await masters()) }).select().single()
    if (error) setErr(error.message); else nav(`/trip/${(data as Trip).id}`)
  }
  const remove = async (t: Trip) => {
    if (!confirm(`Delete "${t.title}"? This cannot be undone.`)) return
    await supabase.from('trips').delete().eq('id', t.id); load()
  }

  const shown = useMemo(() => trips.filter(t =>
    (filter === 'all' || (filter === 'mine') === (t.owner_id === profile!.id)) &&
    (t.title + ' ' + (t.destination ?? '')).toLowerCase().includes(q.toLowerCase())), [trips, q, filter, profile])
  const today = new Date().toISOString().slice(0, 10)
  const upcoming = trips.filter(t => t.start_date && t.start_date >= today).length
  const mine = trips.filter(t => t.owner_id === profile!.id)

  return (
    <div>
      <div className="page-head">
        <div><h1>Trips</h1><p>Build, price and share itineraries for your guests.</p></div>
        <button onClick={() => { setMode(''); setOpen(true) }}><Plus size={18} />New package</button>
      </div>
      {err && <p className="error">{err}</p>}

      <div className="stats">
        {[[<Globe2 size={22} />, trips.length, 'Total itineraries'], [<CalendarDays size={22} />, upcoming, 'Upcoming departures'],
          [<Users size={22} />, mine.length, 'Created by you'], [<Share2 size={22} />, trips.filter(t => t.team_visible).length, 'Shared with team']]
          .map(([ico, n, label], i) => <div className="card stat" key={i}><div className="ico">{ico}</div><div><b>{n as number}</b><span>{label as string}</span></div></div>)}
      </div>

      <div className="toolbar">
        <div className="search"><Search size={16} /><input placeholder="Search trips or destinations" value={q} onChange={e => setQ(e.target.value)} /></div>
        <div className="seg">{(['all', 'mine', 'shared'] as const).map(k =>
          <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{k === 'all' ? 'All' : k === 'mine' ? 'Mine' : 'Team'}</button>)}</div>
      </div>

      {!loaded ? <p className="muted">Loading…</p> : shown.length === 0 ? (
        <div className="empty">
          <Globe2 size={40} />
          <h3>{trips.length ? 'No trips match your search' : 'Create your first itinerary'}</h3>
          <p>{trips.length ? 'Try a different search or filter.' : 'Start from scratch, or load a complete sample to see how a finished proposal looks.'}</p>
          {!trips.length && <div className="row" style={{ justifyContent: 'center' }}>
            <button onClick={() => { setMode(''); setOpen(true) }}><Plus size={16} />New package</button>
            <button className="secondary" onClick={createSample}><Sparkles size={16} />Load Kashmir sample</button></div>}
        </div>
      ) : (
        <div className="trips">
          {shown.map(t => {
            const owner = t.owner_id === profile!.id
            const n = nights(t)
            return (
              <div className="card trip-card" key={t.id}>
                <Link to={t.data.plan ? `/plan/${t.id}` : `/trip/${t.id}`} style={{ color: 'inherit', textDecoration: 'none', display: 'flex', flexDirection: 'column', flex: 1 }}>
                  <div className="trip-banner" style={{ background: grad(t.title) }}>
                    <span><MapPin size={14} />{t.destination || 'Destination not set'}</span>
                    <span className="type-tag">{t.data.plan ? 'Guided' : 'Proposal'}</span>
                  </div>
                  <div className="trip-body">
                    <h3>{t.title}</h3>
                    <div className="trip-meta">
                      {t.data.plan && <span><FileText size={14} />{t.data.plan.ref}</span>}
                      <span><CalendarDays size={14} />{t.start_date ? fmtDate(t.start_date) : 'Dates not set'}</span>
                      {!t.data.plan && n > 0 && <span><Moon size={14} />{n}N / {n + 1}D</span>}
                      <span><Users size={14} />{t.data.travelers ?? 1} traveler{(t.data.travelers ?? 1) > 1 ? 's' : ''}</span>
                    </div>
                  </div>
                </Link>
                <div className="trip-foot">
                  <span className="price">{t.data.plan ? <span className={'badge ' + (t.data.plan.status === 'approved' ? 'green' : t.data.plan.status === 'shared' ? 'blue' : '')}>{t.data.plan.status === 'draft' ? 'Draft' : t.data.plan.status === 'shared' ? 'Shared' : 'Approved'} · {t.data.plan.days.filter(d => d.selected).length} days</span> : tripTotal(t.data, t.data.travelers ?? 1) > 0 ? money(tripTotal(t.data, t.data.travelers ?? 1), t.data.currency) : <span className="muted" style={{ fontWeight: 500 }}>No price yet</span>}</span>
                  <span className="row" style={{ gap: 6 }}>
                    {t.team_visible && <span className="badge blue"><Share2 size={11} />Team</span>}
                    {!owner && <span className="badge amber">Shared</span>}
                    {(owner || profile!.role === 'admin') && <button className="link danger icon" title="Delete" onClick={() => remove(t)}><Trash2 size={16} /></button>}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {open && (
        <div className="modal-bg" onClick={() => setOpen(false)}>
          <div className="card modal" onClick={e => e.stopPropagation()}>
            {!mode ? <>
              <h2>How do you want to build this package?</h2>
              <p className="muted">Both options produce a client-ready PDF. You can use either one for any trip.</p>
              <div className="mode-grid">
                <button type="button" className="mode" onClick={() => setMode('guided')}>
                  <Compass size={26} /><b>Guided builder</b>
                  <span>Pick a destination and a ready-made template, choose only the days you need, then fine-tune activities, hotels and transport from your master data.</span>
                  <span className="badge blue">Fastest</span></button>
                <button type="button" className="mode" onClick={() => setMode('proposal')}>
                  <FileText size={26} /><b>Proposal builder</b>
                  <span>Design a full proposal page by page: summary, day narrative, hotels, add-ons pricing, payment terms and cancellation policy.</span>
                  <span className="badge">Full control</span></button>
              </div>
              <div className="row end"><button type="button" className="secondary" onClick={() => setOpen(false)}>Cancel</button></div>
            </> : mode === 'guided' ? <form onSubmit={createGuided}>
              <h2>Guided builder</h2>
              <label className="field">Package title<input autoFocus placeholder="Kashmir for the Sharma family" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} required /></label>
              <div className="row"><label className="field">Travel start date<input type="date" value={f.start} onChange={e => setF({ ...f, start: e.target.value })} /></label>
                <label className="field">Travelers<input type="number" min={1} value={f.pax} onChange={e => setF({ ...f, pax: Math.max(1, +e.target.value) })} /></label></div>
              <p className="muted small">Next you will choose the destination and template.</p>
              <div className="row end"><button type="button" className="secondary" onClick={() => setMode('')}>Back</button><button>Continue</button></div>
            </form> : <form onSubmit={create}>
            <h2>Proposal builder</h2>
            <label className="field">Trip title<input autoFocus placeholder="Kashmir Couple Tour · 6 Nights / 7 Days" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} required /></label>
            <label className="field">Destination<input placeholder="Srinagar · Gulmarg · Pahalgam" value={f.dest} onChange={e => setF({ ...f, dest: e.target.value })} /></label>
            <div className="row"><label className="field">Start date<input type="date" value={f.start} onChange={e => setF({ ...f, start: e.target.value })} /></label>
              <label className="field">End date<input type="date" value={f.end} onChange={e => setF({ ...f, end: e.target.value })} /></label></div>
            <div className="row end">
              <button type="button" className="link" onClick={createSample}><Sparkles size={16} />Use Kashmir sample instead</button>
              <button type="button" className="secondary" onClick={() => setMode('')}>Back</button>
              <button>Create trip</button>
            </div>
          </form>}
          </div>
        </div>
      )}
    </div>
  )
}
