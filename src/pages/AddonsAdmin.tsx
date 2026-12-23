import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Addon } from '../lib/types'

export default function AddonsAdmin() {
  const [rows, setRows] = useState<Addon[]>([])
  const [err, setErr] = useState('')
  const load = async () => {
    const { data, error } = await supabase.from('addons').select('*').order('created_at')
    if (error) setErr(error.message); else setRows((data ?? []) as Addon[])
  }
  useEffect(() => { load() }, [])

  const patch = async (a: Addon, p: Partial<Addon>) => {
    setRows(rows.map(r => (r.id === a.id ? { ...r, ...p } : r)))
    const { error } = await supabase.from('addons').update(p).eq('id', a.id)
    if (error) setErr(error.message)
  }
  const add = async () => {
    const { error } = await supabase.from('addons').insert({ name: 'New add-on', rate: 0, unit: 'fixed', active: true })
    if (error) setErr(error.message); else load()
  }
  const del = async (a: Addon) => {
    if (confirm('Delete add-on "' + a.name + '"? Itineraries that already use it keep their saved rate.')) {
      await supabase.from('addons').delete().eq('id', a.id); load()
    }
  }

  return (
    <div>
      {err && <p className="error">{err}</p>}
      <table>
        <thead><tr><th>Add-on</th><th>Rate</th><th>Charged</th><th>Active</th><th /></tr></thead>
        <tbody>
          {rows.map(a => (
            <tr key={a.id}>
              <td><input value={a.name} onChange={e => patch(a, { name: e.target.value })} /></td>
              <td><input type="number" min={0} step="0.01" className="num" value={a.rate} onChange={e => patch(a, { rate: +e.target.value })} /></td>
              <td><select value={a.unit} onChange={e => patch(a, { unit: e.target.value as Addon['unit'] })}>
                <option value="fixed">Fixed (per quantity)</option><option value="per_person">Per person</option></select></td>
              <td><input type="checkbox" checked={a.active} onChange={e => patch(a, { active: e.target.checked })} /></td>
              <td><button className="link danger" onClick={() => del(a)}>Delete</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="muted">No add-ons yet. Examples: Airport transfer, Local guide, Travel insurance.</p>}
      <button onClick={add}>+ New add-on</button>
    </div>
  )
}
