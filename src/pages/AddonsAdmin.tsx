import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { readTable, saveTable, yes } from '../lib/excel'
import ExcelBar from './ExcelBar'
import type { Addon } from '../lib/types'

const HEAD = ['Name', 'Rate', 'Charged', 'Active']
const unitText = (u: Addon['unit']) => (u === 'per_person' ? 'Per person' : 'Fixed')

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

  const importFile = async (f: File) => {
    const table = await readTable(f)
    const errors: string[] = []
    const fresh: Omit<Addon, 'id'>[] = []
    let updated = 0
    for (const [i, r] of table.entries()) {
      const name = r['name']
      if (!name) { errors.push(`Row ${i + 2}: Name is empty`); continue }
      const rate = Number((r['rate'] ?? '').replace(/,/g, ''))
      if (!Number.isFinite(rate) || r['rate'] === '') { errors.push(`Row ${i + 2}: "${name}" has no valid Rate`); continue }
      const unit: Addon['unit'] = /person|pax|head/i.test(r['charged'] ?? r['unit'] ?? '') ? 'per_person' : 'fixed'
      const active = yes(r['active'])
      const found = rows.find(x => x.name.toLowerCase() === name.toLowerCase())
      if (found) {
        const { error } = await supabase.from('addons').update({ rate, unit, active }).eq('id', found.id)
        if (error) errors.push(`Row ${i + 2}: ${error.message}`); else updated++
      } else if (!fresh.some(x => x.name.toLowerCase() === name.toLowerCase())) fresh.push({ name, rate, unit, active })
    }
    if (fresh.length) { const { error } = await supabase.from('addons').insert(fresh); if (error) errors.push(error.message) }
    await load()
    return { summary: `${fresh.length} added, ${updated} updated${errors.length ? `, ${errors.length} skipped` : ''}`, errors }
  }

  return (
    <div>
      {err && <p className="error">{err}</p>}
      <ExcelBar
        hint="Columns: Name, Rate, Charged (Fixed or Per person), Active (Yes/No). Existing add-ons with the same name get the new rate."
        onFile={importFile}
        onTemplate={() => saveTable('addons-template.xlsx', HEAD, [['Airport transfer', 1500, 'Fixed', 'Yes'], ['Local guide', 800, 'Per person', 'Yes']])}
        onExport={() => saveTable('addons-rates.xlsx', HEAD, rows.map(a => [a.name, a.rate, unitText(a.unit), a.active ? 'Yes' : 'No']))}
      />
      {rows.length > 0 && <div className="data-table"><table>
        <thead><tr><th>Add-on</th><th>Rate</th><th>Charged</th><th>Status</th><th /></tr></thead>
        <tbody>{rows.map(a => (
          <tr key={a.id}>
            <td><input value={a.name} onChange={e => patch(a, { name: e.target.value })} /></td>
            <td><input type="number" min={0} step="0.01" className="num" value={a.rate} onChange={e => patch(a, { rate: +e.target.value })} /></td>
            <td><select value={a.unit} onChange={e => patch(a, { unit: e.target.value as Addon['unit'] })}>
              <option value="fixed">Fixed, per quantity</option><option value="per_person">Per person</option></select></td>
            <td><label className="row"><input type="checkbox" checked={a.active} onChange={e => patch(a, { active: e.target.checked })} />
              <span className={'badge ' + (a.active ? 'green' : '')}>{a.active ? 'Active' : 'Hidden'}</span></label></td>
            <td style={{ textAlign: 'right' }}><button className="link danger icon" title="Delete" onClick={() => del(a)}><Trash2 size={16} /></button></td>
          </tr>))}
        </tbody></table></div>}
      {!rows.length && <div className="empty"><h3>No add-ons yet</h3><p>Upload an Excel sheet above, or add them one by one. Examples: Airport transfer, Local guide, Travel insurance.</p></div>}
      <p><button onClick={add}><Plus size={16} />New add-on</button></p>
    </div>
  )
}
