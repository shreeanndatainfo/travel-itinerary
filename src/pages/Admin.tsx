import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import AgencySettings from './AgencySettings'
import AddonsAdmin from './AddonsAdmin'
import { createMember } from '../lib/members'
import type { Master, MasterSpec, Profile } from '../lib/types'

export default function Admin() {
  const { profile: me } = useAuth()
  const [users, setUsers] = useState<Profile[]>([])
  const [masters, setMasters] = useState<Master[]>([])
  const [err, setErr] = useState('')
  const [nm, setNm] = useState({ name: '', email: '', password: '', role: 'member' as Profile['role'] })
  const [note, setNote] = useState('')

  const load = async () => {
    const [u, m] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at'),
      supabase.from('masters').select('*').order('created_at'),
    ])
    if (u.error) setErr(u.error.message)
    setUsers((u.data ?? []) as Profile[]); setMasters((m.data ?? []) as Master[])
  }
  useEffect(() => { load() }, [])

  const addMember = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setNote('')
    const m = await createMember(nm.email, nm.password, nm.name, nm.role)
    if (m) setErr(m)
    else { setNote('Created ' + nm.email + '. Share the password with them securely.'); setNm({ ...nm, name: '', email: '', password: '' }); load() }
  }
  const patchUser = async (id: string, p: Partial<Profile>) => {
    const { error } = await supabase.from('profiles').update(p).eq('id', id)
    if (error) setErr(error.message); else load()
  }
  const patchMaster = async (m: Master, p: Partial<Master>) => {
    setMasters(masters.map(x => (x.id === m.id ? { ...x, ...p } : x)))
    await supabase.from('masters').update({ name: p.name ?? m.name, spec: p.spec ?? m.spec }).eq('id', m.id)
  }
  const addMaster = async () => {
    await supabase.from('masters').insert({
      name: 'New master', created_by: me!.id,
      spec: { layout: 'planner', accent: '#0ea5e9', font: 'system-ui, sans-serif', showHeader: true, showFooter: true },
    }); load()
  }
  const delMaster = async (m: Master) => {
    if (confirm(`Delete master "${m.name}"? Pages using it will show a missing-master notice.`)) {
      await supabase.from('masters').delete().eq('id', m.id); load()
    }
  }
  const delUser = async (u: Profile) => {
    // removes the profile row; also remove the auth user in Supabase dashboard to fully delete
    if (confirm(`Remove ${u.email} and all their trips?`)) { await supabase.from('profiles').delete().eq('id', u.id); load() }
  }
  const spec = (m: Master, p: Partial<MasterSpec>) => patchMaster(m, { spec: { ...m.spec, ...p } })

  return (
    <div>
      {err && <p className="error">{err}</p>}
      <h2>Travel agency details</h2>
      <AgencySettings />

      <h2>Add-ons master (fixed rates)</h2>
      <AddonsAdmin />

      <h2>Team members</h2>
      <form className="row card" onSubmit={addMember}>
        <input placeholder="Full name" value={nm.name} onChange={e => setNm({ ...nm, name: e.target.value })} required />
        <input type="email" placeholder="Email" value={nm.email} onChange={e => setNm({ ...nm, email: e.target.value })} required />
        <input type="text" placeholder="Password (min 6)" minLength={6} value={nm.password} onChange={e => setNm({ ...nm, password: e.target.value })} required />
        <select value={nm.role} onChange={e => setNm({ ...nm, role: e.target.value as Profile['role'] })}><option value="member">Team member</option><option value="admin">Admin</option></select>
        <button>Add member</button>
        {note && <span className="ok">{note}</span>}
      </form>
      <table>
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Active</th><th /></tr></thead>
        <tbody>
          {users.map(u => (
            <tr key={u.id}>
              <td>{u.full_name}</td><td>{u.email}</td>
              <td>
                <select value={u.role} disabled={u.id === me!.id} onChange={e => patchUser(u.id, { role: e.target.value as Profile['role'] })}>
                  <option value="member">Team member</option><option value="admin">Admin</option>
                </select>
              </td>
              <td><input type="checkbox" checked={u.active} disabled={u.id === me!.id} onChange={e => patchUser(u.id, { active: e.target.checked })} /></td>
              <td>{u.id !== me!.id && <button className="link danger" onClick={() => delUser(u)}>Remove</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Master pages <button onClick={addMaster}>+ New master</button></h2>
      <div className="grid">
        {masters.map(m => (
          <div className="card" key={m.id}>
            <input value={m.name} onChange={e => patchMaster(m, { name: e.target.value })} />
            <label>Layout <select value={m.spec.layout} onChange={e => spec(m, { layout: e.target.value as MasterSpec['layout'] })}>
              <option value="cover">Cover</option><option value="planner">Day planner</option>
              <option value="map">Map</option><option value="budget">Budget</option>
              <option value="summary">Tour summary</option><option value="itinerary">Day-wise itinerary</option><option value="terms">Terms &amp; policies</option></select></label>
            <label>Accent <input type="color" value={m.spec.accent} onChange={e => spec(m, { accent: e.target.value })} /></label>
            <label>Font <select value={m.spec.font} onChange={e => spec(m, { font: e.target.value })}>
              <option value="system-ui, sans-serif">Sans</option><option value="Georgia, serif">Serif</option>
              <option value="'Courier New', monospace">Mono</option></select></label>
            <label><input type="checkbox" checked={m.spec.showHeader} onChange={e => spec(m, { showHeader: e.target.checked })} /> Header</label>
            <label><input type="checkbox" checked={m.spec.showFooter} onChange={e => spec(m, { showFooter: e.target.checked })} /> Footer</label>
            <button className="link danger" onClick={() => delMaster(m)}>Delete</button>
          </div>
        ))}
      </div>
    </div>
  )
}
