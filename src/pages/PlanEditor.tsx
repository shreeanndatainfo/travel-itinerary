import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { GripVertical, Trash2, Plus, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BedDouble, Bus, Check, Clock, FileDown, Loader2, MapPin, Search, UtensilsCrossed, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import { useAgency } from '../auth/AgencyContext'
import { fetchCatalog } from '../lib/catalog'
import { addDays, fmtDate, fmtShort } from '../lib/proposal'
import { uid, type CatRow, type Plan, type PlanActivity, type PlanDay, type TemplateDay, type Trip } from '../lib/types'

const STEPS = ['Destination & template', 'Select days', 'Activities', 'Hotel & transport', 'Preview & export']
const STATUS: Record<Plan['status'], string> = { draft: 'Draft', shared: 'Shared with customer', approved: 'Approved by customer' }

const toActivity = (r: CatRow): PlanActivity => ({
  id: r.id, name: r.name, description: r.data.description ?? '', duration: r.data.duration ?? '',
  type: r.kind === 'attraction' ? 'Attraction' : 'Activity',
})

export default function PlanEditor() {
  const { id } = useParams()
  const { profile } = useAuth()
  const { agency } = useAgency()
  const [trip, setTrip] = useState<Trip | null>(null)
  const [cat, setCat] = useState<CatRow[]>([])
  const [step, setStep] = useState(0)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [err, setErr] = useState('')
  const timer = useRef<number | undefined>(undefined)
  const drag = useRef<{ t: 'day'; i: number } | { t: 'act'; from: number; id: string } | null>(null)
  const [over, setOver] = useState('')

  useEffect(() => {
    (async () => {
      const [t, c] = await Promise.all([supabase.from('trips').select('*').eq('id', id!).single(), fetchCatalog()])
      if (t.error) { setErr(t.error.message); return }
      const tr = t.data as Trip
      setTrip(tr); setCat(c.filter(r => r.active))
      if (tr.data.plan?.days.length) setStep(2)
    })()
  }, [id])

  const dests = useMemo(() => cat.filter(r => r.kind === 'destination' && r.name.toLowerCase().includes(q.toLowerCase())), [cat, q])
  if (err) return <p className="error">{err}</p>
  if (!trip || !trip.data.plan) return <p className="muted">Loading…</p>
  const plan = trip.data.plan
  const canEdit = trip.owner_id === profile!.id || profile!.role === 'admin'
  const chosen = plan.days.filter(d => d.selected)
  const sel = plan.destinations ?? (plan.destinationId ? [{ id: plan.destinationId, name: plan.destination, country: plan.country }] : [])
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

  const save = (next: Trip) => {
    setTrip(next); setStatus('Saving…')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(async () => {
      const { error } = await supabase.from('trips').update({
        title: next.title, destination: next.destination, start_date: next.start_date, end_date: next.end_date, data: next.data,
      }).eq('id', next.id)
      setStatus(error ? 'Save failed: ' + error.message : 'Saved')
      if (!error) setTrip(t => (t ? { ...t, updated_at: new Date().toISOString() } : t))
    }, 600)
  }
  const setPlan = (p: Plan, extra: Partial<Trip> = {}) => save({ ...trip, ...extra, data: { ...trip.data, plan: p } })
  const setDay = (n: number, p: Partial<PlanDay>) => setPlan({ ...plan, days: plan.days.map(d => (d.number === n ? { ...d, ...p } : d)) })

  // ---- step 0 ----
  const toggleDestination = (d: CatRow) => {
    const next = sel.some(x => x.id === d.id) ? sel.filter(x => x.id !== d.id) : [...sel, { id: d.id, name: d.name, country: d.data.country ?? '' }]
    const label = next.map(x => x.name).join(' · ')
    setPlan({ ...plan, destinations: next, destinationId: next[0]?.id ?? '', destination: label, country: next[0]?.country ?? '' }, { destination: label })
  }
  const blankDay = (n: number): PlanDay => ({ id: uid(), number: n, title: 'New day', description: '', selected: true, activities: [], hotel: null, transport: null, meals: [], locationId: sel[0]?.id, location: sel[0]?.name })
  const pickTemplate = (t: CatRow) => {
    if (plan.days.length && !confirm('Add the days of "' + t.name + '" after your current days?\n(Use "Clear all days" first if you want to start over.)')) return
    const byId = (i: string) => cat.find(r => r.id === i)
    const base = plan.days.length
    const days: PlanDay[] = (t.data.days as TemplateDay[] ?? []).map((d, i) => {
      const h = byId(d.hotelId), x = byId(d.transportId), loc = byId(d.destinationId ?? t.data.destinationId)
      return {
        id: uid(), number: base + i + 1, title: d.title, description: d.description, selected: true,
        locationId: loc?.id, location: loc?.name,
        activities: d.activityIds.map(byId).filter((r): r is CatRow => !!r).map(toActivity),
        hotel: h ? { id: h.id, name: h.name, category: h.data.category ?? '' } : null,
        transport: x ? { id: x.id, name: x.name, type: x.data.type ?? '' } : null,
        meals: d.mealIds.map(byId).filter((r): r is CatRow => !!r).map(m => ({ id: m.id, name: m.name, type: m.data.type ?? '' })),
      }
    })
    setPlan({ ...plan, templateId: t.id, template: plan.template ? plan.template + ' + ' + t.name : t.name, days: [...plan.days, ...days] }, { title: trip.title || t.name })
  }
  const tplMatches = (r: CatRow) => sel.some(x => x.id === r.data.destinationId || (r.data.days as TemplateDay[] ?? []).some(d => d.destinationId === x.id))
  const renumber = (days: PlanDay[]) => days.map((d, i) => ({ ...d, number: i + 1 }))
  const dropDay = (to: number) => {
    const g = drag.current; setOver(''); drag.current = null
    if (!g || g.t !== 'day' || g.i === to) return
    const days = [...plan.days]; const [m] = days.splice(g.i, 1); days.splice(to, 0, m)
    setPlan({ ...plan, days: renumber(days) })
  }
  const dropAct = (toNum: number, beforeId?: string) => {
    const g = drag.current; setOver(''); drag.current = null
    if (!g || g.t !== 'act' || beforeId === g.id) return
    const act = plan.days.find(d => d.number === g.from)?.activities.find(a => a.id === g.id)
    if (!act) return
    if (g.from !== toNum && plan.days.find(d => d.number === toNum)!.activities.some(a => a.id === g.id)) { setStatus('Already on Day ' + toNum + ' (no duplicates on a day)'); return }
    setPlan({ ...plan, days: plan.days.map(d => {
      if (d.number !== g.from && d.number !== toNum) return d
      let acts = d.number === g.from ? d.activities.filter(a => a.id !== g.id) : d.activities
      if (d.number === toNum) { const i = beforeId ? acts.findIndex(a => a.id === beforeId) : -1; acts = i < 0 ? [...acts, act] : [...acts.slice(0, i), act, ...acts.slice(i)] }
      return { ...d, activities: acts }
    }) })
  }

  const dayDate = (n: number) => (trip.start_date ? addDays(trip.start_date, n - 1) : '')
  const canNext = step === 0 ? sel.length > 0 && plan.days.length > 0 : step === 1 ? chosen.length > 0 : true
  const inLoc = (r: CatRow, d: PlanDay) => (d.locationId ? r.data.destinationId === d.locationId : sel.some(x => x.id === r.data.destinationId))
  const thingsFor = (d: PlanDay) => cat.filter(r => (r.kind === 'activity' || r.kind === 'attraction') && inLoc(r, d))

  const moveAct = (d: PlanDay, i: number, by: number) => {
    const a = [...d.activities]; [a[i], a[i + by]] = [a[i + by], a[i]]; setDay(d.number, { activities: a })
  }
  const addAct = (d: PlanDay, actId: string) => {
    const r = cat.find(x => x.id === actId)
    if (!r || d.activities.some(a => a.id === actId)) return // BR-05: no duplicates on a day
    setDay(d.number, { activities: [...d.activities, toActivity(r)] })
  }

  return (
    <div className="plan">
      <div className="no-print">
        <Link to="/" className="back"><ArrowLeft size={16} />All trips</Link>
        <div className="editor-top">
          <div className="grow">
            <input className="title-input" value={trip.title} disabled={!canEdit} onChange={e => save({ ...trip, title: e.target.value })} />
            <div className="chips">
              <span className="chip"><b>{plan.ref}</b></span>
              {plan.destination && <span className="chip"><MapPin size={13} />{plan.destination}</span>}
              {trip.created_at && <span className="chip">Created {fmtDate(trip.created_at.slice(0, 10))}</span>}
              {trip.updated_at && <span className="chip">Modified {fmtDate(trip.updated_at.slice(0, 10))}</span>}
            </div>
          </div>
          <div className="row">
            <span className="save-state">{status === 'Saving…' ? <Loader2 size={14} className="spin" /> : status === 'Saved' ? <Check size={14} /> : null}{status}</span>
            <select value={plan.status} disabled={!canEdit} onChange={e => setPlan({ ...plan, status: e.target.value as Plan['status'] })}>
              {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </div>
        </div>
        <ol className="stepper">{STEPS.map((s, i) => (
          <li key={s} className={(i === step ? 'on ' : '') + (i < step ? 'done' : '')}>
            <button className="link" disabled={i > 0 && plan.days.length === 0} onClick={() => setStep(i)}><span>{i < step ? <Check size={14} /> : i + 1}</span>{s}</button></li>))}</ol>
      </div>

      {step === 0 && <div className="no-print">
        <div className="card">
          <h3>1. Choose one or more destinations</h3>
          <div className="search wide-search"><Search size={16} /><input placeholder="Search destinations" value={q} onChange={e => setQ(e.target.value)} /></div>
          <div className="pick-grid">
            {dests.map(d => <button key={d.id} disabled={!canEdit} className={'pick' + (sel.some(x => x.id === d.id) ? ' on' : '')} onClick={() => toggleDestination(d)}>
              <MapPin size={18} /><b>{d.name}</b><small>{d.data.country}</small></button>)}
          </div>
          {!cat.some(r => r.kind === 'destination') && <p className="notice">No active destinations yet. An administrator can add them under Master data (or load the sample data there).</p>}
        </div>
        {sel.length > 0 && <div className="card" style={{ marginTop: 16 }}>
          <div className="row between"><h3>2. Add days from templates, or start blank</h3>
            <span className="row">{plan.days.length > 0 && <button className="secondary" onClick={() => confirm('Remove all days?') && setPlan({ ...plan, days: [], templateId: '', template: '' })}><Trash2 size={15} />Clear all days</button>}
              <button className="secondary" onClick={() => setPlan({ ...plan, days: [...plan.days, blankDay(plan.days.length + 1)] })}><Plus size={15} />Add blank day</button></span></div>
          <p className="muted">{plan.days.length ? plural(plan.days.length, 'day') + ' so far. Add more templates to combine locations.' : 'Pick a template to fill in days, or add blank days.'}</p>
          <div className="tpl-grid">
            {cat.filter(r => r.kind === 'template' && tplMatches(r)).map(t => (
              <button key={t.id} disabled={!canEdit} className="tpl-pick" onClick={() => pickTemplate(t)}>
                <b>{t.name}</b><span className="badge blue">{plural((t.data.days ?? []).length, 'day')}</span>
                <small>{t.data.description}</small>
                <small className="muted">{(t.data.days ?? []).map((d: TemplateDay) => d.title).filter(Boolean).join(' · ')}</small>
              </button>))}
          </div>
          {!cat.some(r => r.kind === 'template' && tplMatches(r)) && <p className="notice">No active templates for the selected destinations. Add blank days instead.</p>}
        </div>}
      </div>}

      {step === 1 && <div className="card no-print">
        <div className="row between"><h3>Days &amp; locations</h3>
          <span className="row"><button className="secondary" onClick={() => setPlan({ ...plan, days: plan.days.map(d => ({ ...d, selected: true })) })}>Select all</button>
            <button className="secondary" onClick={() => setPlan({ ...plan, days: plan.days.map(d => ({ ...d, selected: false })) })}>Clear</button>
            <button className="secondary" onClick={() => setPlan({ ...plan, days: [...plan.days, blankDay(plan.days.length + 1)] })}><Plus size={15} />Add day</button></span></div>
        <p className="muted">Drag the handle to reorder days, set where each day takes place, and tick the days to include. Unselected days stay out of the preview and PDF.</p>
        <div className="day-pick">{plan.days.map((d, i) => (
          <div key={d.id} className={'day-opt' + (d.selected ? ' on' : '') + (over === 'd' + i ? ' over' : '')}
            onDragOver={e => { if (drag.current?.t === 'day') { e.preventDefault(); setOver('d' + i) } }} onDrop={() => dropDay(i)}>
            {canEdit && <span className="grip" draggable title="Drag to reorder" onDragStart={e => { drag.current = { t: 'day', i }; e.dataTransfer.setDragImage(e.currentTarget.parentElement!, 10, 10) }} onDragEnd={() => setOver('')}><GripVertical size={18} /></span>}
            <input type="checkbox" checked={d.selected} disabled={!canEdit} onChange={e => setDay(d.number, { selected: e.target.checked })} />
            <span className="day-no">Day {d.number}</span>
            <div className="grow"><input className="wide" value={d.title} disabled={!canEdit} placeholder="Day title" onChange={e => setDay(d.number, { title: e.target.value })} />
              <small className="muted">{plural(d.activities.length, 'activity').replace('activitys', 'activities')}{d.hotel ? ' · ' + d.hotel.name : ''}</small></div>
            <select value={d.locationId ?? ''} disabled={!canEdit} onChange={e => { const x = sel.find(y => y.id === e.target.value); setDay(d.number, { locationId: x?.id, location: x?.name }) }}>
              <option value="">Location…</option>
              {d.locationId && !sel.some(x => x.id === d.locationId) && <option value={d.locationId}>{d.location}</option>}
              {sel.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
            {canEdit && <button className="link danger icon" title="Remove day" onClick={() => setPlan({ ...plan, days: renumber(plan.days.filter(x => x.id !== d.id)) })}><Trash2 size={16} /></button>}
          </div>))}</div>
        <p><b>{chosen.length}</b> of {plan.days.length} days selected</p>
      </div>}

      {step === 2 && <div className="no-print">
        {chosen.map(d => (
          <div className={'card day-card' + (over === 'c' + d.number ? ' over' : '')} key={d.id}
            onDragOver={e => { if (drag.current?.t === 'act') { e.preventDefault(); setOver('c' + d.number) } }} onDrop={() => dropAct(d.number)}>
            <div className="row between"><div><span className="day-no">Day {d.number}</span> <b>{d.title}</b>{d.location && <span className="badge blue" style={{ marginLeft: 8 }}><MapPin size={11} />{d.location}</span>}{dayDate(d.number) && <small className="muted"> · {fmtShort(dayDate(d.number))}</small>}</div></div>
            <input className="wide" value={d.description} disabled={!canEdit} onChange={e => setDay(d.number, { description: e.target.value })} placeholder="Day description" />
            <ol className="acts">{d.activities.map((a, i) => (
              <li key={a.id} draggable={canEdit} onDragStart={() => { drag.current = { t: 'act', from: d.number, id: a.id } }} onDragEnd={() => setOver('')}
                onDragOver={e => { if (drag.current?.t === 'act') { e.preventDefault(); e.stopPropagation() } }} onDrop={e => { e.stopPropagation(); dropAct(d.number, a.id) }}>
                {canEdit && <GripVertical size={16} className="grip" />}<span className="seq">{i + 1}</span>
                <div className="grow"><b>{a.name}</b> <span className="badge">{a.type}</span>{a.duration && <span className="muted small"> <Clock size={12} style={{ verticalAlign: -1 }} /> {a.duration}</span>}
                  <small>{a.description}</small></div>
                {canEdit && <span className="row" style={{ gap: 0 }}>
                  <button className="link icon" disabled={i === 0} onClick={() => moveAct(d, i, -1)} title="Move up"><ArrowUp size={15} /></button>
                  <button className="link icon" disabled={i === d.activities.length - 1} onClick={() => moveAct(d, i, 1)} title="Move down"><ArrowDown size={15} /></button>
                  <button className="link danger icon" onClick={() => setDay(d.number, { activities: d.activities.filter(x => x.id !== a.id) })} title="Remove"><X size={15} /></button></span>}
              </li>))}</ol>
            {!d.activities.length && <p className="muted">No activities yet. Drop one here from another day, or add from the list.</p>}
            {canEdit && <select value="" onChange={e => e.target.value && addAct(d, e.target.value)}>
              <option value="">+ Add an activity or attraction</option>
              {thingsFor(d).filter(t => !d.activities.some(a => a.id === t.id)).map(t => <option key={t.id} value={t.id}>{t.name} ({t.kind}){t.data.duration ? ' · ' + t.data.duration : ''}</option>)}</select>}
          </div>))}
      </div>}

      {step === 3 && <div className="no-print">
        {chosen.map((d, idx) => (
          <div className="card day-card" key={d.id}>
            <div><span className="day-no">Day {d.number}</span> <b>{d.title}</b></div>
            <div className="row">
              <label className="field"><span><BedDouble size={13} /> Hotel</span>
                <select disabled={!canEdit} value={d.hotel?.id ?? ''} onChange={e => { const h = cat.find(r => r.id === e.target.value); setDay(d.number, { hotel: h ? { id: h.id, name: h.name, category: h.data.category ?? '' } : null }) }}>
                  <option value="">Not required</option>
                  {d.hotel && !cat.some(r => r.id === d.hotel!.id) && <option value={d.hotel.id}>{d.hotel.name} (no longer available)</option>}
                  {cat.filter(r => r.kind === 'hotel' && inLoc(r, d)).map(h => <option key={h.id} value={h.id}>{h.name}{h.data.category ? ' · ' + h.data.category : ''}</option>)}</select></label>
              <label className="field"><span><Bus size={13} /> Transport</span>
                <select disabled={!canEdit} value={d.transport?.id ?? ''} onChange={e => { const x = cat.find(r => r.id === e.target.value); setDay(d.number, { transport: x ? { id: x.id, name: x.name, type: x.data.type ?? '' } : null }) }}>
                  <option value="">Not required</option>
                  {d.transport && !cat.some(r => r.id === d.transport!.id) && <option value={d.transport.id}>{d.transport.name} (no longer available)</option>}
                  {cat.filter(r => r.kind === 'transport').map(x => <option key={x.id} value={x.id}>{x.name}{x.data.type ? ' · ' + x.data.type : ''}</option>)}</select></label>
            </div>
            <div className="field"><span><UtensilsCrossed size={13} /> Meals</span><span className="row">
              {cat.filter(r => r.kind === 'meal').map(m => <label key={m.id} className="row" style={{ textTransform: 'none', fontWeight: 500 }}>
                <input type="checkbox" disabled={!canEdit} checked={d.meals.some(x => x.id === m.id)}
                  onChange={e => setDay(d.number, { meals: e.target.checked ? [...d.meals, { id: m.id, name: m.name, type: m.data.type ?? '' }] : d.meals.filter(x => x.id !== m.id) })} />{m.name}</label>)}</span></div>
            {idx === 0 && chosen.length > 1 && d.hotel && canEdit && <button className="secondary" onClick={() => setPlan({ ...plan, days: plan.days.map(x => (x.selected ? { ...x, hotel: d.hotel } : x)) })}>Use this hotel on every selected day</button>}
          </div>))}
      </div>}

      {step === 4 && <div>
        <div className="row between no-print" style={{ marginBottom: 14 }}>
          <p className="muted" style={{ margin: 0 }}>{chosen.length} day{chosen.length === 1 ? '' : 's'} included. Changes are saved automatically and the reference number stays the same.</p>
          <button onClick={() => window.print()}><FileDown size={16} />Download PDF</button>
        </div>
        <article className="plan-doc">
          <header className="pd-head">
            <div className="pd-brand">{agency.logo && <img src={agency.logo} alt="" />}<div><h2>{agency.name}</h2>{agency.tagline && <p>{agency.tagline}</p>}</div></div>
            <div className="pd-contact">{[agency.phone, agency.email, agency.website].filter(Boolean).map(x => <div key={x}>{x}</div>)}{agency.address && <div>{agency.address}</div>}</div>
          </header>
          <section className="pd-title">
            <small>TRAVEL ITINERARY</small>
            <h1>{trip.title}</h1>
            <div className="pd-facts">
              <div><span>Reference</span><b>{plan.ref}</b></div>
              <div><span>Destination</span><b>{plan.destination}{sel.length === 1 && plan.country ? ', ' + plan.country : ''}</b></div>
              <div><span>Package</span><b>{plan.template}</b></div>
              <div><span>Travel date</span><b>{trip.start_date ? fmtDate(trip.start_date) : 'To be confirmed'}</b></div>
              <div><span>Days included</span><b>{chosen.map(d => d.number).join(', ')}</b></div>
              <div><span>Prepared</span><b>{fmtDate((trip.updated_at ?? new Date().toISOString()).slice(0, 10))}</b></div>
            </div>
          </section>
          {chosen.map(d => (
            <section className="pd-day" key={d.id}>
              <div className="pd-day-head"><span>Day {d.number}</span><div><h3>{d.title}</h3><small>{[d.location, dayDate(d.number) && fmtShort(dayDate(d.number))].filter(Boolean).join(' · ')}</small></div></div>
              {d.description && <p className="pd-lead">{d.description}</p>}
              <ol className="pd-acts">{d.activities.map(a => (
                <li key={a.id}><b>{a.name}</b>{a.duration && <em> · {a.duration}</em>}{a.description && <p>{a.description}</p>}</li>))}</ol>
              <div className="pd-stay">
                <div><BedDouble size={15} /><span>Stay</span><b>{d.hotel ? d.hotel.name + (d.hotel.category ? ' (' + d.hotel.category + ')' : '') : 'Not included'}</b></div>
                <div><Bus size={15} /><span>Transport</span><b>{d.transport ? d.transport.name : 'Not included'}</b></div>
                <div><UtensilsCrossed size={15} /><span>Meals</span><b>{d.meals.length ? d.meals.map(m => m.name).join(', ') : 'Not included'}</b></div>
              </div>
            </section>))}
          <footer className="pd-foot">{agency.name}{agency.phone && ' · ' + agency.phone}{agency.email && ' · ' + agency.email} · Ref {plan.ref}</footer>
        </article>
      </div>}

      <div className="wizard-nav no-print">
        <button className="secondary" disabled={step === 0} onClick={() => setStep(step - 1)}><ArrowLeft size={16} />Back</button>
        {step < 4 && <button disabled={!canNext} onClick={() => setStep(step + 1)}>Next<ArrowRight size={16} /></button>}
      </div>
    </div>
  )
}
