import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Plus, Trash2, UserPlus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import AgencySettings from './AgencySettings'
import AddonsAdmin from './AddonsAdmin'
import CatalogAdmin, { TemplatesAdmin } from './CatalogAdmin'
import { KINDS } from '../lib/catalog'
import { createMember } from '../lib/members'
import type { CatKind, Master, MasterSpec, Profile } from '../lib/types'

const initials = (s: string) => s.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase() || '?'
const HEAD: Record<string, [string, string]> = {
  agency: ['Agency profile', 'Your name, logo and contact details appear on every proposal.'],
  team: ['Team members', 'Add people, set their role and switch access on or off.'],
  addons: ['Add-ons & rates', 'Fixed-rate extras that your team can add to any activity. Totals update automatically.'],
  masters: ['Page layouts', 'Reusable page layouts for proposals. Change one and every page using it follows.'],
}

export default function Admin() {
  const { tab = 'agency' } = useParams()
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
      spec: { layout: 'planner', accent: '#2563eb', font: 'Inter, system-ui, sans-serif', showHeader: true, showFooter: true },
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
  const kind = tab in KINDS ? (tab as CatKind) : null
  const [title, sub] = kind ? [KINDS[kind].plural, KINDS[kind].hint] : HEAD[tab] ?? HEAD.agency

  return (
    <div>
      <div className="page-head"><div><h1>{title}</h1><p>{sub}</p></div>
        {tab === 'masters' && <button onClick={addMaster}><Plus size={17} />New master</button>}</div>
      {err && <p className="error">{err}</p>}

      {tab === 'agency' && <AgencySettings />}
      {tab === 'addons' && <AddonsAdmin />}
      {kind === 'template' && <TemplatesAdmin />}
      {kind && kind !== 'template' && <CatalogAdmin key={kind} kind={kind} />}

      {tab === 'team' && <>
        <form className="card" onSubmit={addMember} style={{ marginBottom: 20 }}>
          <h3 style={{ marginBottom: 14, display: 'flex', gap: 8, alignItems: 'center' }}><UserPlus size={18} />Add a team member</h3>
          <div className="form-grid">
            <label className="field">Full name<input value={nm.name} onChange={e => setNm({ ...nm, name: e.target.value })} required /></label>
            <label className="field">Email<input type="email" value={nm.email} onChange={e => setNm({ ...nm, email: e.target.value })} required /></label>
            <label className="field">Password<input minLength={6} value={nm.password} onChange={e => setNm({ ...nm, password: e.target.value })} required /></label>
            <label className="field">Role<select value={nm.role} onChange={e => setNm({ ...nm, role: e.target.value as Profile['role'] })}><option value="member">Team member</option><option value="admin">Administrator</option></select></label>
            <button>Add member</button>
          </div>
          {note && <p className="ok" style={{ marginBottom: 0 }}>{note}</p>}
        </form>
        <div className="data-table"><table>
          <thead><tr><th>Member</th><th>Role</th><th>Access</th><th /></tr></thead>
          <tbody>{users.map(u => (
            <tr key={u.id}>
              <td><div className="person"><span className="avatar">{initials(u.full_name || u.email)}</span><div><b>{u.full_name || '—'}</b><small>{u.email}</small></div></div></td>
              <td><select value={u.role} disabled={u.id === me!.id} onChange={e => patchUser(u.id, { role: e.target.value as Profile['role'] })}>
                <option value="member">Team member</option><option value="admin">Administrator</option></select></td>
              <td><label className="row"><input type="checkbox" checked={u.active} disabled={u.id === me!.id} onChange={e => patchUser(u.id, { active: e.target.checked })} />
                <span className={'badge ' + (u.active ? 'green' : 'amber')}>{u.active ? 'Active' : 'Disabled'}</span></label></td>
              <td style={{ textAlign: 'right' }}>{u.id !== me!.id && <button className="link danger icon" title="Remove" onClick={() => delUser(u)}><Trash2 size={16} /></button>}</td>
            </tr>))}
          </tbody></table></div>
      </>}

      {tab === 'masters' && (
        <div className="admin-grid">
          {masters.map(m => (
            <div className="card master-card" key={m.id}>
              <div className="swatch" style={{ background: m.spec.accent }} />
              <input value={m.name} style={{ fontWeight: 700 }} onChange={e => patchMaster(m, { name: e.target.value })} />
              <label className="field">Layout<select value={m.spec.layout} onChange={e => spec(m, { layout: e.target.value as MasterSpec['layout'] })}>
                <option value="summary">Tour summary</option><option value="itinerary">Day-wise itinerary</option><option value="terms">Terms &amp; policies</option>
                <option value="cover">Cover</option><option value="planner">Activities &amp; costs</option><option value="map">Map</option><option value="budget">Budget</option></select></label>
              <div className="row">
                <label className="field" style={{ flex: 'none', minWidth: 0 }}>Accent<input type="color" value={m.spec.accent} onChange={e => spec(m, { accent: e.target.value })} /></label>
                <label className="field">Font<select value={m.spec.font} onChange={e => spec(m, { font: e.target.value })}>
                  <option value="Inter, system-ui, sans-serif">Modern sans</option><option value="Georgia, serif">Classic serif</option>
                  <option value="'Courier New', monospace">Mono</option></select></label>
              </div>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="row"><label className="row"><input type="checkbox" checked={m.spec.showHeader} onChange={e => spec(m, { showHeader: e.target.checked })} />Header</label>
                  <label className="row"><input type="checkbox" checked={m.spec.showFooter} onChange={e => spec(m, { showFooter: e.target.checked })} />Footer</label></span>
                <button className="link danger icon" title="Delete master" onClick={() => delMaster(m)}><Trash2 size={16} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
