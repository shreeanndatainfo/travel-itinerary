import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import type { Master, Trip } from '../lib/types'
import { defaultTerms, makePages, PAGE_SET, sampleKashmir } from '../lib/templates'

export default function Dashboard() {
  const { profile } = useAuth()
  const nav = useNavigate()
  const [trips, setTrips] = useState<Trip[]>([])
  const [err, setErr] = useState('')
  const [title, setTitle] = useState('')
  const [dest, setDest] = useState('')

  const load = async () => {
    const { data, error } = await supabase.from('trips').select('*').order('updated_at', { ascending: false })
    if (error) setErr(error.message); else setTrips(data as Trip[])
  }
  useEffect(() => { load() }, [])

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    const { data: ms } = await supabase.from('masters').select('*').order('created_at')
    const masters = (ms ?? []) as Master[]
    const { data, error } = await supabase.from('trips')
      .insert({ owner_id: profile!.id, title, destination: dest, data: { pages: makePages(masters, PAGE_SET), days: [], hotels: [], ...defaultTerms() } })
      .select().single()
    if (error) setErr(error.message); else nav(`/trip/${(data as Trip).id}`)
  }

  const createSample = async () => {
    const { data: ms } = await supabase.from('masters').select('*').order('created_at')
    const { data, error } = await supabase.from('trips').insert({ owner_id: profile!.id, ...sampleKashmir((ms ?? []) as Master[]) }).select().single()
    if (error) setErr(error.message); else nav(`/trip/${(data as Trip).id}`)
  }

  const remove = async (t: Trip) => {
    if (!confirm(`Delete "${t.title}"?`)) return
    await supabase.from('trips').delete().eq('id', t.id)
    load()
  }

  return (
    <div>
      <form className="row" onSubmit={create}>
        <input placeholder="New trip title" value={title} onChange={e => setTitle(e.target.value)} required />
        <input placeholder="Destination" value={dest} onChange={e => setDest(e.target.value)} />
        <button>Create trip</button>
        <button type="button" className="link" onClick={createSample}>or start from a sample (Kashmir 6N/7D)</button>
      </form>
      {err && <p className="error">{err}</p>}
      <div className="grid">
        {trips.map(t => (
          <div className="card" key={t.id}>
            <h3><Link to={`/trip/${t.id}`}>{t.title}</Link></h3>
            <p className="muted">{t.destination || '—'}</p>
            <p className="muted">{t.owner_id === profile!.id ? 'Yours' : 'Shared by team'}{t.team_visible && t.owner_id === profile!.id ? ' · visible to team' : ''}</p>
            {(t.owner_id === profile!.id || profile!.role === 'admin') &&
              <button className="link danger" onClick={() => remove(t)}>Delete</button>}
          </div>
        ))}
        {!trips.length && <p className="muted">No trips yet. Create one above.</p>}
      </div>
    </div>
  )
}
