import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import PageRenderer, { resolveSpec } from '../masters/PageRenderer'
import { uid, type Master, type Trip, type TripData } from '../lib/types'

export default function TripEditor() {
  const { id } = useParams()
  const { profile } = useAuth()
  const [trip, setTrip] = useState<Trip | null>(null)
  const [masters, setMasters] = useState<Master[]>([])
  const [current, setCurrent] = useState(0)
  const [status, setStatus] = useState('')
  const [err, setErr] = useState('')
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    (async () => {
      const [t, m] = await Promise.all([
        supabase.from('trips').select('*').eq('id', id!).single(),
        supabase.from('masters').select('*').order('created_at'),
      ])
      if (t.error) setErr(t.error.message); else setTrip(t.data as Trip)
      setMasters((m.data ?? []) as Master[])
    })()
  }, [id])

  if (err) return <p className="error">{err}</p>
  if (!trip) return <p>Loading…</p>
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

  return (
    <div>
      <div className="trip-head">
        {canEdit ? (
          <div className="row">
            <input value={trip.title} onChange={e => save({ ...trip, title: e.target.value })} />
            <input placeholder="Destination" value={trip.destination ?? ''} onChange={e => save({ ...trip, destination: e.target.value })} />
            <input type="date" value={trip.start_date ?? ''} onChange={e => save({ ...trip, start_date: e.target.value || null })} />
            <input type="date" value={trip.end_date ?? ''} onChange={e => save({ ...trip, end_date: e.target.value || null })} />
            <input type="number" min={0} className="num" placeholder="Budget" value={trip.budget || ''} onChange={e => save({ ...trip, budget: +e.target.value })} />
            <label><input type="checkbox" checked={trip.team_visible} onChange={e => save({ ...trip, team_visible: e.target.checked })} /> Share with team</label>
          </div>
        ) : <h2>{trip.title} <small className="muted">(view only)</small></h2>}
        <span className="muted">{status}</span>
        <button className="link" onClick={() => window.print()}>🖨 Print / PDF</button>
      </div>

      <div className="tabs">
        {pages.map((p, i) => <button key={p.id} className={i === current ? 'tab on' : 'tab'} onClick={() => setCurrent(i)}>{p.title}</button>)}
        {canEdit && <button className="tab" onClick={addPage}>+ Page</button>}
      </div>

      {page && master && canEdit && (
        <div className="row panel">
          <input value={page.title} onChange={e => patchPage({ title: e.target.value })} />
          <label>Master <select value={page.masterId} onChange={e => patchPage({ masterId: e.target.value })}>
            {masters.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
          <label>Accent <input type="color" value={resolveSpec(master, page).accent} onChange={e => patchPage({ overrides: { ...page.overrides, accent: e.target.value } })} /></label>
          <label><input type="checkbox" checked={resolveSpec(master, page).showHeader} onChange={e => patchPage({ overrides: { ...page.overrides, showHeader: e.target.checked } })} /> Header</label>
          <label><input type="checkbox" checked={resolveSpec(master, page).showFooter} onChange={e => patchPage({ overrides: { ...page.overrides, showFooter: e.target.checked } })} /> Footer</label>
          <button className="link" onClick={() => patchPage({ overrides: {} })}>Reset to master</button>
          <button className="link danger" onClick={() => { setData({ ...trip.data, pages: pages.filter(p => p.id !== page.id) }); setCurrent(0) }}>Delete page</button>
        </div>
      )}

      {page && master
        ? <PageRenderer trip={trip} page={page} master={master} canEdit={canEdit} onData={setData} />
        : <p className="muted">{pages.length ? 'Master page not found.' : 'No pages yet.'}</p>}
    </div>
  )
}
