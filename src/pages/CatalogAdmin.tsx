import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Search, Sparkles, Trash2, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { readTable, readWorkbook, saveTable, saveWorkbook } from '../lib/excel'
import { fetchCatalog, importRows, importWorkbook, KINDS, loadSampleCatalog, sheetHeader, sheetRow, workbookSheets } from '../lib/catalog'
import { uid, type CatKind, type CatRow, type TemplateDay } from '../lib/types'
import ExcelBar from './ExcelBar'

function useCatalog() {
  const [all, setAll] = useState<CatRow[]>([])
  const [err, setErr] = useState('')
  const load = async () => setAll(await fetchCatalog())
  useEffect(() => { load() }, [])
  const patch = async (r: CatRow, p: Partial<Pick<CatRow, 'name' | 'active' | 'data'>>) => {
    setAll(a => a.map(x => (x.id === r.id ? { ...x, ...p } : x)))
    const { error } = await supabase.from('catalog').update(p).eq('id', r.id)
    if (error) setErr(error.message)
  }
  const remove = async (r: CatRow) => {
    if (!confirm(`Delete "${r.name}"? Saved itineraries keep their own copy. Prefer switching it to Inactive if you may need it again.`)) return
    await supabase.from('catalog').delete().eq('id', r.id); load()
  }
  return { all, load, patch, remove, err, setErr }
}

export function WorkbookBar({ onDone }: { onDone: () => void }) {
  return <ExcelBar
    hint="One workbook for everything. Sheets: Destinations, Activities, Attractions, Hotels, Transport, Meals and Templates (one row per template day). Items are matched by name, so you can re-upload to update."
    onFile={async f => { const r = await importWorkbook(await readWorkbook(f)); onDone(); return r }}
    onTemplate={async () => saveWorkbook('master-data-template.xlsx', workbookSheets([], true))}
    onExport={async () => saveWorkbook('master-data.xlsx', workbookSheets(await fetchCatalog(), false))} />
}

export default function CatalogAdmin({ kind }: { kind: CatKind }) {
  const { all, load, patch, remove, err, setErr } = useCatalog()
  const [q, setQ] = useState('')
  const meta = KINDS[kind]
  const dests = all.filter(r => r.kind === 'destination')
  const rows = useMemo(() => all.filter(r => r.kind === kind && r.name.toLowerCase().includes(q.toLowerCase())), [all, kind, q])
  const needsDest = meta.fields.some(f => f.type === 'dest')

  const add = async () => {
    const data: Record<string, unknown> = {}
    for (const f of meta.fields) data[f.key] = f.type === 'dest' ? dests[0]?.id ?? '' : f.type === 'select' ? f.options![0] : ''
    const { error } = await supabase.from('catalog').insert({ kind, name: 'New ' + meta.label.toLowerCase(), active: true, data })
    if (error) setErr(error.message); else load()
  }
  const sample = async () => { const m = await loadSampleCatalog(); if (m) setErr(m); load() }

  const importFile = async (f: File) => {
    const r = await importRows(kind, await readTable(f), all)
    await load()
    return { summary: `${r.added} added, ${r.updated} updated${r.errors.length ? `, ${r.errors.length} skipped` : ''}`, errors: r.errors }
  }
  const sampleRows = (): (string | number)[][] => {
    const d = dests[0]?.name ?? 'Kashmir'
    return meta.fields.length ? [['Example', ...meta.fields.map(f => f.type === 'dest' ? d : f.type === 'select' ? f.options![0] : f.key === 'country' ? 'India' : 'Text goes here'), 'Yes']] : []
  }

  return (
    <div>
      {err && <p className="error">{err}</p>}
      {kind === 'destination' && <WorkbookBar onDone={load} />}
      <ExcelBar
        hint={'Columns: ' + sheetHeader(kind).join(', ') + (needsDest ? '. Destination must match an existing destination name.' : '. Existing rows with the same name are updated.')}
        onFile={importFile}
        onTemplate={() => saveTable(`${kind}-template.xlsx`, sheetHeader(kind), sampleRows())}
        onExport={() => saveTable(`${kind}-master.xlsx`, sheetHeader(kind), all.filter(r => r.kind === kind).map(r => sheetRow(kind, r, all)))}
      />
      {needsDest && !dests.length && <p className="notice">Add a destination first. {meta.plural} are linked to destinations.</p>}
      <div className="toolbar">
        <div className="search"><Search size={16} /><input placeholder={`Search ${meta.plural.toLowerCase()}`} value={q} onChange={e => setQ(e.target.value)} /></div>
        <button onClick={add} disabled={needsDest && !dests.length}><Plus size={16} />New {meta.label.toLowerCase()}</button>
      </div>
      {rows.length > 0 ? <div className="data-table"><table>
        <thead><tr><th>Name</th>{meta.fields.map(f => <th key={f.key}>{f.label}</th>)}<th>Status</th><th /></tr></thead>
        <tbody>{rows.map(r => (
          <tr key={r.id} className={r.active ? '' : 'inactive'}>
            <td><input value={r.name} onChange={e => patch(r, { name: e.target.value })} /></td>
            {meta.fields.map(f => (
              <td key={f.key}>
                {f.type === 'dest' ? <select value={r.data.destinationId ?? ''} onChange={e => patch(r, { data: { ...r.data, destinationId: e.target.value } })}>
                  <option value="">Select…</option>{dests.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
                  : f.type === 'select' ? <select value={r.data[f.key] ?? ''} onChange={e => patch(r, { data: { ...r.data, [f.key]: e.target.value } })}>
                    {f.options!.map(o => <option key={o}>{o}</option>)}</select>
                  : <input value={r.data[f.key] ?? ''} onChange={e => patch(r, { data: { ...r.data, [f.key]: e.target.value } })} />}
              </td>))}
            <td><label className="row"><input type="checkbox" checked={r.active} onChange={e => patch(r, { active: e.target.checked })} />
              <span className={'badge ' + (r.active ? 'green' : '')}>{r.active ? 'Active' : 'Inactive'}</span></label></td>
            <td style={{ textAlign: 'right' }}><button className="link danger icon" title="Delete" onClick={() => remove(r)}><Trash2 size={16} /></button></td>
          </tr>))}
        </tbody></table></div>
        : <div className="empty"><h3>No {meta.plural.toLowerCase()} yet</h3><p>{meta.hint}</p>
          {kind === 'destination' && <button onClick={sample}><Sparkles size={16} />Load sample master data (Kashmir)</button>}</div>}
      <p className="muted small">Inactive items stay in saved itineraries but cannot be picked for new ones.</p>
    </div>
  )
}

export function TemplatesAdmin() {
  const { all, load, patch, remove, err, setErr } = useCatalog()
  const [open, setOpen] = useState<string | null>(null)
  const dests = all.filter(r => r.kind === 'destination')
  const list = all.filter(r => r.kind === 'template')
  const add = async () => {
    const { data, error } = await supabase.from('catalog').insert({ kind: 'template', name: 'New itinerary template', active: true, data: { destinationId: dests[0]?.id ?? '', description: '', days: [] } }).select().single()
    if (error) setErr(error.message); else { await load(); setOpen((data as CatRow).id) }
  }

  return (
    <div>
      {err && <p className="error">{err}</p>}
      <WorkbookBar onDone={load} />
      {!dests.length && <p className="notice">Add a destination under Master data first.</p>}
      <div className="toolbar"><span className="muted">{list.length} template{list.length === 1 ? '' : 's'}</span>
        <button onClick={add} disabled={!dests.length}><Plus size={16} />New template</button></div>
      {list.map(t => <TemplateCard key={t.id} t={t} all={all} open={open === t.id} toggle={() => setOpen(open === t.id ? null : t.id)} patch={patch} remove={remove} />)}
      {!list.length && <div className="empty"><h3>No itinerary templates yet</h3><p>{KINDS.template.hint}</p></div>}
    </div>
  )
}

function TemplateCard({ t, all, open, toggle, patch, remove }: {
  t: CatRow; all: CatRow[]; open: boolean; toggle: () => void
  patch: (r: CatRow, p: Partial<Pick<CatRow, 'name' | 'active' | 'data'>>) => void; remove: (r: CatRow) => void
}) {
  const days: TemplateDay[] = t.data.days ?? []
  const destId: string = t.data.destinationId ?? ''
  const pick = (k: CatKind, dest = destId) => all.filter(r => r.kind === k && r.active && (k === 'transport' || k === 'meal' || r.data.destinationId === dest))
  const name = (id: string) => all.find(r => r.id === id)?.name ?? '(removed)'
  const setDays = (d: TemplateDay[]) => patch(t, { data: { ...t.data, days: d } })
  const upd = (i: number, p: Partial<TemplateDay>) => setDays(days.map((d, j) => (j === i ? { ...d, ...p } : d)))
  const move = (i: number, by: number) => { const d = [...days]; [d[i], d[i + by]] = [d[i + by], d[i]]; setDays(d) }

  return (
    <div className={'card tpl' + (t.active ? '' : ' inactive')}>
      <div className="tpl-head">
        <button className="link" onClick={toggle}>{open ? '▾' : '▸'}</button>
        <input value={t.name} onChange={e => patch(t, { name: e.target.value })} style={{ fontWeight: 700, flex: 1 }} />
        <select value={destId} onChange={e => patch(t, { data: { ...t.data, destinationId: e.target.value, days: days.map(d => ({ ...d, activityIds: [], hotelId: '' })) } })}>
          <option value="">Destination…</option>{all.filter(r => r.kind === 'destination').map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        <span className="badge blue">{days.length} day{days.length === 1 ? '' : 's'}</span>
        <label className="row"><input type="checkbox" checked={t.active} onChange={e => patch(t, { active: e.target.checked })} /><span className={'badge ' + (t.active ? 'green' : '')}>{t.active ? 'Active' : 'Inactive'}</span></label>
        <button className="link danger icon" onClick={() => remove(t)} title="Delete"><Trash2 size={16} /></button>
      </div>
      {open && <div className="tpl-body">
        <label className="field">Description<input value={t.data.description ?? ''} onChange={e => patch(t, { data: { ...t.data, description: e.target.value } })} /></label>
        {days.map((d, i) => (
          <div className="tpl-day" key={d.id}>
            <div className="tpl-day-head">
              <span className="day-no">Day {i + 1}</span>
              <input value={d.title} placeholder="Day title" onChange={e => upd(i, { title: e.target.value })} style={{ flex: 1 }} />
              <select value={d.destinationId ?? destId} title="Location of this day" onChange={e => upd(i, { destinationId: e.target.value, activityIds: [], hotelId: '' })}>
                {all.filter(r => r.kind === 'destination').map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
              <button className="link icon" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={15} /></button>
              <button className="link icon" disabled={i === days.length - 1} onClick={() => move(i, 1)}><ArrowDown size={15} /></button>
              <button className="link danger icon" onClick={() => setDays(days.filter((_, j) => j !== i))}><Trash2 size={15} /></button>
            </div>
            <input className="wide" value={d.description} placeholder="Day description" onChange={e => upd(i, { description: e.target.value })} />
            <div className="chips-row">
              {d.activityIds.map(id => <span className="chip" key={id}>{name(id)}<button className="link icon" onClick={() => upd(i, { activityIds: d.activityIds.filter(x => x !== id) })}><X size={12} /></button></span>)}
              <select value="" onChange={e => e.target.value && upd(i, { activityIds: [...d.activityIds, e.target.value] })}>
                <option value="">+ Add activity or attraction</option>
                {[...pick('activity', d.destinationId ?? destId), ...pick('attraction', d.destinationId ?? destId)].filter(x => !d.activityIds.includes(x.id)).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
            </div>
            <div className="row">
              <label className="field">Hotel<select value={d.hotelId} onChange={e => upd(i, { hotelId: e.target.value })}><option value="">None</option>{pick('hotel', d.destinationId ?? destId).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
              <label className="field">Transport<select value={d.transportId} onChange={e => upd(i, { transportId: e.target.value })}><option value="">None</option>{pick('transport').map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
              <div className="field">Meals<span className="row">{pick('meal').map(m => <label key={m.id} className="row" style={{ textTransform: 'none', fontWeight: 500 }}>
                <input type="checkbox" checked={d.mealIds.includes(m.id)} onChange={e => upd(i, { mealIds: e.target.checked ? [...d.mealIds, m.id] : d.mealIds.filter(x => x !== m.id) })} />{m.name}</label>)}</span></div>
            </div>
          </div>))}
        <button className="secondary" onClick={() => setDays([...days, { id: uid(), title: '', description: '', activityIds: [], hotelId: '', transportId: '', mealIds: [] }])}><Plus size={16} />Add day</button>
      </div>}
    </div>
  )
}
