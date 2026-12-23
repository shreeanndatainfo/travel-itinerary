import { supabase } from './supabase'
import { uid, type CatKind, type CatRow } from './types'

export interface Field { key: string; label: string; type: 'text' | 'long' | 'number' | 'select' | 'dest'; options?: string[] }
export interface KindMeta { label: string; plural: string; hint: string; fields: Field[] }

const dest: Field = { key: 'destinationId', label: 'Destination', type: 'dest' }
export const KINDS: Record<CatKind, KindMeta> = {
  destination: { label: 'Destination', plural: 'Destinations', hint: 'Cities and regions you sell. Everything else is linked to a destination.',
    fields: [{ key: 'country', label: 'Country', type: 'text' }, { key: 'description', label: 'Description', type: 'long' }] },
  template: { label: 'Itinerary template', plural: 'Itinerary templates', hint: 'Ready-made day-by-day packages. Agents pick the days they need.', fields: [] },
  activity: { label: 'Activity', plural: 'Activities', hint: 'Experiences that can be placed on a day.',
    fields: [dest, { key: 'duration', label: 'Duration', type: 'text' }, { key: 'description', label: 'Description', type: 'long' }] },
  attraction: { label: 'Attraction', plural: 'Attractions', hint: 'Sightseeing places and landmarks.',
    fields: [dest, { key: 'duration', label: 'Duration', type: 'text' }, { key: 'description', label: 'Description', type: 'long' }] },
  hotel: { label: 'Hotel', plural: 'Hotels', hint: 'Accommodation options, by destination.',
    fields: [dest, { key: 'category', label: 'Category', type: 'select', options: ['Budget', '3-Star', '4-Star', '5-Star', 'Houseboat', 'Resort', 'Homestay'] }, { key: 'description', label: 'Description', type: 'long' }] },
  transport: { label: 'Transport', plural: 'Transport', hint: 'Vehicles and transfers.',
    fields: [{ key: 'type', label: 'Type', type: 'select', options: ['Car', 'Van', 'Bus', 'Flight', 'Train', 'Boat', 'Other'] }, { key: 'description', label: 'Description', type: 'long' }] },
  meal: { label: 'Meal', plural: 'Meals', hint: 'Breakfast, lunch and dinner options.',
    fields: [{ key: 'type', label: 'Meal', type: 'select', options: ['Breakfast', 'Lunch', 'Dinner'] }, { key: 'description', label: 'Description', type: 'long' }] },
}
export const KIND_ORDER: CatKind[] = ['destination', 'template', 'activity', 'attraction', 'hotel', 'transport', 'meal']

export const fetchCatalog = async (): Promise<CatRow[]> =>
  ((await supabase.from('catalog').select('*').order('created_at')).data ?? []) as CatRow[]

export const newRef = () => {
  const n = new Date(), p = (x: number) => String(x).padStart(2, '0')
  const d = `${n.getFullYear()}${p(n.getMonth() + 1)}${p(n.getDate())}`
  return `ITN-${d}-${uid().slice(0, 4).toUpperCase()}`
}

// ---- Excel import: matches header names to field labels; upserts by name within a kind ----
export interface ImportResult { added: number; updated: number; errors: string[] }
export async function importRows(kind: CatKind, rows: Record<string, string>[], all: CatRow[]): Promise<ImportResult> {
  const meta = KINDS[kind]
  const dests = all.filter(r => r.kind === 'destination')
  const mine = all.filter(r => r.kind === kind)
  const res: ImportResult = { added: 0, updated: 0, errors: [] }
  const inserts: Record<string, unknown>[] = []
  for (const [i, r] of rows.entries()) {
    const line = i + 2
    const name = r['name'] ?? ''
    if (!name) { res.errors.push(`Row ${line}: Name is empty`); continue }
    const data: Record<string, any> = {}
    let bad = false
    for (const f of meta.fields) {
      const v = r[f.label.toLowerCase()] ?? r[f.key.toLowerCase()] ?? ''
      if (f.type === 'dest') {
        if (!v) { res.errors.push(`Row ${line}: ${f.label} is empty`); bad = true; break }
        const d = dests.find(x => x.name.toLowerCase() === v.toLowerCase())
        if (!d) { res.errors.push(`Row ${line}: destination "${v}" does not exist. Import destinations first.`); bad = true; break }
        data.destinationId = d.id
      } else if (f.type === 'number') data[f.key] = Number(v) || 0
      else data[f.key] = v
    }
    if (bad) continue
    const active = r['active'] == null || r['active'] === '' ? true : /^(y|yes|true|1|active)/i.test(r['active'])
    const found = mine.find(x => x.name.toLowerCase() === name.toLowerCase())
    if (found) {
      const { error } = await supabase.from('catalog').update({ name, active, data: { ...found.data, ...data } }).eq('id', found.id)
      if (error) res.errors.push(`Row ${line}: ${error.message}`); else res.updated++
    } else inserts.push({ kind, name, active, data })
  }
  if (inserts.length) {
    const { error } = await supabase.from('catalog').insert(inserts)
    if (error) res.errors.push(error.message); else res.added = inserts.length
  }
  return res
}

export const sheetHeader = (kind: CatKind) => ['Name', ...KINDS[kind].fields.map(f => f.label), 'Active']
export const sheetRow = (kind: CatKind, r: CatRow, all: CatRow[]) => [
  r.name,
  ...KINDS[kind].fields.map(f => f.type === 'dest' ? (all.find(x => x.id === r.data.destinationId)?.name ?? '') : (r.data[f.key] ?? '')),
  r.active ? 'Yes' : 'No',
]

// ---- sample data so the guided builder can be tried straight away ----
export async function loadSampleCatalog(): Promise<string | null> {
  const ins = async (kind: CatKind, name: string, data: Record<string, unknown>) => {
    const { data: row, error } = await supabase.from('catalog').insert({ kind, name, active: true, data }).select().single()
    if (error) throw new Error(error.message)
    return (row as CatRow).id
  }
  try {
    const d = await ins('destination', 'Kashmir', { country: 'India', description: 'Srinagar, Gulmarg and Pahalgam: lakes, meadows and Mughal gardens.' })
    const act = (n: string, dur: string, desc: string) => ins('activity', n, { destinationId: d, duration: dur, description: desc })
    const att = (n: string, dur: string, desc: string) => ins('attraction', n, { destinationId: d, duration: dur, description: desc })
    const a1 = await act('Shikara ride on Dal Lake', '2 hours', 'A traditional wooden boat ride past floating gardens and houseboats.')
    const a2 = await act('Gondola ride at Gulmarg', '3 hours', 'Cable car to Kongdoori and Apharwat with Himalayan views.')
    const a3 = await act('Houseboat dinner', '2 hours', 'A Kashmiri dinner served on a heritage houseboat.')
    const a4 = await act('Pony ride to Baisaran', '3 hours', 'A scenic meadow trail near Pahalgam.')
    const a5 = await act('Shopping at Lal Chowk', '2 hours', 'Local handicrafts, dry fruits and shawls.')
    const t1 = await att('Mughal Gardens (Nishat and Shalimar)', '2 hours', 'Terraced 17th-century gardens beside Dal Lake.')
    const t2 = await att('Pari Mahal', '1 hour', 'Terraced garden with sweeping views over Srinagar.')
    const t3 = await att('Betaab Valley', '2 hours', 'A green valley made famous by Bollywood.')
    const t4 = await att('Avantipura ruins', '1 hour', 'Ruined 9th-century temples on the way to Pahalgam.')
    const h1 = await ins('hotel', 'Lakeview Hotel, Srinagar', { destinationId: d, category: '4-Star', description: 'Lake-facing rooms near Boulevard Road.' })
    const h2 = await ins('hotel', 'Meadow Resort, Gulmarg', { destinationId: d, category: 'Resort', description: 'Hill resort close to the gondola.' })
    const h3 = await ins('hotel', 'Riverside Resort, Pahalgam', { destinationId: d, category: '4-Star', description: 'Riverside cottages in the Lidder valley.' })
    const x1 = await ins('transport', 'Private sedan with driver', { type: 'Car', description: 'Air-conditioned sedan for the full day.' })
    const x2 = await ins('transport', 'Airport transfer', { type: 'Car', description: 'Pickup or drop at Srinagar airport.' })
    const m1 = await ins('meal', 'Breakfast', { type: 'Breakfast', description: 'Hotel buffet breakfast.' })
    const m2 = await ins('meal', 'Lunch', { type: 'Lunch', description: 'Set-menu lunch.' })
    const m3 = await ins('meal', 'Dinner', { type: 'Dinner', description: 'Kashmiri dinner at the hotel.' })
    const day = (title: string, description: string, activityIds: string[], hotelId: string, transportId: string, mealIds: string[]) =>
      ({ id: uid(), title, description, activityIds, hotelId, transportId, mealIds })
    await ins('template', 'Kashmir Express (2 Days)', { destinationId: d, description: 'A short break in Srinagar.', days: [
      day('Arrival in Srinagar', 'Airport pickup, Mughal Gardens and a sunset Shikara ride.', [t1, a1], h1, x2, [m1, m3]),
      day('Srinagar sightseeing', 'Pari Mahal, shopping and a houseboat dinner.', [t2, a5, a3], h1, x1, [m1, m3]),
    ] })
    await ins('template', 'Kashmir Classic (4 Days)', { destinationId: d, description: 'Srinagar, Gulmarg and Pahalgam.', days: [
      day('Arrival in Srinagar', 'Airport pickup, Mughal Gardens and a Shikara ride.', [t1, a1], h1, x2, [m1, m3]),
      day('Srinagar to Gulmarg', 'Drive to Gulmarg and take the gondola.', [a2], h2, x1, [m1, m2, m3]),
      day('Gulmarg to Pahalgam', 'Drive via Avantipura to Pahalgam.', [t4, a4], h3, x1, [m1, m3]),
      day('Pahalgam sightseeing and departure', 'Betaab Valley, then transfer to the airport.', [t3, a5], h3, x2, [m1]),
    ] })
    return null
  } catch (e) { return (e as Error).message }
}
