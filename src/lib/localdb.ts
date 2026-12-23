// Browser-only stand-in for the subset of the Supabase client this app uses.
// Mirrors the roles/RLS rules in supabase/schema.sql. Data lives in localStorage on ONE
// device, so it is for trying the app out; use real Supabase for a real team.
type Row = Record<string, any>
interface DB { users: Row[]; profiles: Row[]; masters: Row[]; trips: Row[]; agency: Row[]; addons: Row[]; catalog: Row[]; v?: number }
const defaultAgency = (): Row => ({ id: 1, name: 'My Travel Agency', tagline: '', address: '', phone: '', email: '', website: '', tax_id: '', logo: '', reg_no: '', operator: '' })
type Result = { data: any; error: { message: string } | null }

type Table = 'users' | 'profiles' | 'masters' | 'trips' | 'agency' | 'addons' | 'catalog'
const KEY = 'tp_db', SKEY = 'tp_session'
const uuid = () => crypto.randomUUID()
const seedMasters = (): Row[] => [
  ['Tour Summary', 'summary', '#1d4e89', 'Inter, system-ui, sans-serif', false, true],
  ['Day-wise Itinerary', 'itinerary', '#1d4e89', 'Inter, system-ui, sans-serif', false, true],
  ['Terms & Policies', 'terms', '#1d4e89', 'Inter, system-ui, sans-serif', false, true],
  ['Cover', 'cover', '#0ea5e9', 'Georgia, serif', true, true],
  ['Day Planner', 'planner', '#16a34a', 'Inter, system-ui, sans-serif', true, true],
  ['Map Focus', 'map', '#9333ea', 'Inter, system-ui, sans-serif', true, false],
  ['Budget', 'budget', '#ea580c', 'Inter, system-ui, sans-serif', true, true],
].map(([name, layout, accent, font, showHeader, showFooter], i) => ({
  id: uuid(), name, created_by: null, created_at: new Date(Date.now() + i).toISOString(),
  spec: { layout, accent, font, showHeader, showFooter },
}))

const load = (): DB => {
  const raw = localStorage.getItem(KEY)
  if (raw) { const d = JSON.parse(raw); d.agency ??= [defaultAgency()]; d.addons ??= []; d.catalog ??= []; d.agency[0] = { ...defaultAgency(), ...d.agency[0] }
    if ((d.v ?? 0) < 2) { // add the proposal-style masters to older local data
      for (const m of seedMasters()) if (['summary', 'itinerary', 'terms'].includes(m.spec.layout) && !d.masters.some((x: Row) => x.spec.layout === m.spec.layout)) d.masters.push(m)
      d.v = 2; localStorage.setItem(KEY, JSON.stringify(d))
    }
    return d }
  const db: DB = { users: [], profiles: [], masters: seedMasters(), trips: [], agency: [defaultAgency()], addons: [], catalog: [], v: 2 }
  localStorage.setItem(KEY, JSON.stringify(db))
  return db
}
const save = (db: DB) => localStorage.setItem(KEY, JSON.stringify(db))
const hash = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))]
    .map(b => b.toString(16).padStart(2, '0')).join('')

const listeners = new Set<(e: string, s: any) => void>()
const getSession = () => { const r = localStorage.getItem(SKEY); return r ? JSON.parse(r) : null }
const setSession = (s: any) => {
  if (s) localStorage.setItem(SKEY, JSON.stringify(s)); else localStorage.removeItem(SKEY)
  listeners.forEach(l => l(s ? 'SIGNED_IN' : 'SIGNED_OUT', s))
}

const me = (db: DB) => { const s = getSession(); return s ? db.profiles.find(p => p.id === s.user.id) ?? null : null }
const isAdmin = (db: DB) => { const p = me(db); return !!p && p.role === 'admin' && p.active }
const isActive = (db: DB) => !!me(db)?.active
const deny = (m = 'Permission denied'): Result => ({ data: null, error: { message: m } })

class Builder {
  private op: 'select' | 'insert' | 'update' | 'delete' = 'select'
  private payload: Row = {}
  private filters: [string, any][] = []
  private sort: [string, boolean] | null = null
  private one = false
  private returning = false
  private table: Table
  constructor(table: Table) { this.table = table }
  select() { if (this.op !== 'select') this.returning = true; return this }
  insert(row: Row) { this.op = 'insert'; this.payload = row; return this }
  update(p: Row) { this.op = 'update'; this.payload = p; return this }
  delete() { this.op = 'delete'; return this }
  eq(c: string, v: any) { this.filters.push([c, v]); return this }
  order(c: string, o?: { ascending?: boolean }) { this.sort = [c, o?.ascending !== false]; return this }
  single() { this.one = true; return this }
  then(res: (r: Result) => any, rej?: any) { return Promise.resolve().then(() => this.run()).then(res, rej) }

  private canSee(db: DB, r: Row) {
    const u = me(db)
    switch (this.table) {
      case 'profiles': return !!u && (r.id === u.id || isAdmin(db))
      case 'masters': return isActive(db)
      case 'trips': return isActive(db) && (r.owner_id === u!.id || r.team_visible || isAdmin(db))
      case 'agency': return true
      case 'addons': return isActive(db)
      case 'catalog': return isActive(db) && (isAdmin(db) || r.active)
      default: return false
    }
  }
  private canWrite(db: DB, r: Row) {
    const u = me(db)
    switch (this.table) {
      case 'profiles': return !!u && (r.id === u.id || isAdmin(db))
      case 'masters': return isAdmin(db)
      case 'agency': return isAdmin(db)
      case 'addons': case 'catalog': return isAdmin(db)
      case 'trips': return isActive(db) && (r.owner_id === u!.id || isAdmin(db))
      default: return false
    }
  }

  private run(): Result {
    const db = load()
    const rows = db[this.table]
    const match = (r: Row) => this.filters.every(([c, v]) => r[c] === v)
    let out: Row[] = []

    if (this.op === 'insert') {
      const list = Array.isArray(this.payload) ? this.payload : [this.payload]
      const u = me(db)
      if ((this.table === 'masters' || this.table === 'addons' || this.table === 'catalog') && !isAdmin(db)) return deny()
      if (this.table === 'profiles' || this.table === 'agency') return deny()
      for (const p of list) {
        const r: Row = { id: uuid(), created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...p }
        if (this.table === 'trips' && !(isActive(db) && r.owner_id === u?.id)) return deny()
        if (this.table === 'trips') { r.team_visible ??= false; r.budget ??= 0 }
        rows.push(r); out.push(r)
      }
    } else if (this.op === 'update') {
      for (const r of rows.filter(x => match(x) && this.canWrite(db, x))) {
        if (this.table === 'profiles' && ('role' in this.payload || 'active' in this.payload) &&
          (this.payload.role !== r.role || this.payload.active !== r.active) && !isAdmin(db))
          return deny('Only admins can change role or active status')
        Object.assign(r, this.payload)
        if (this.table === 'trips') r.updated_at = new Date().toISOString()
        out.push(r)
      }
    } else if (this.op === 'delete') {
      const del = rows.filter(x => match(x) && this.canWrite(db, x))
      ;(db[this.table] as Row[]) = rows.filter(x => !del.includes(x))
      if (this.table === 'profiles') {
        db.users = db.users.filter(u => !del.some(d => d.id === u.id))
        db.trips = db.trips.filter(t => !del.some(d => d.id === t.owner_id))
      }
      out = del
    } else {
      out = rows.filter(x => match(x) && this.canSee(db, x))
    }
    save(db)

    if (this.sort) {
      const [c, asc] = this.sort
      out = [...out].sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1))
    }
    const wantsData = this.op === 'select' || this.returning
    if (this.one) {
      return out[0] ? { data: out[0], error: null } : { data: null, error: { message: 'No rows found (or access denied)' } }
    }
    return { data: wantsData ? out : null, error: null }
  }
}

export const localClient = {
  from: (t: string) => new Builder(t as Table),
  auth: {
    getSession: async () => ({ data: { session: getSession() } }),
    onAuthStateChange: (cb: (e: string, s: any) => void) => {
      listeners.add(cb)
      return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } }
    },
    signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
      const db = load()
      const u = db.users.find(x => x.email === email.trim().toLowerCase())
      if (!u || u.hash !== (await hash(password))) return { error: { message: 'Invalid email or password' } }
      setSession({ user: { id: u.id, email: u.email } })
      return { error: null }
    },
    signUp: async ({ email, password, options }: { email: string; password: string; options?: { data?: Row } }) => {
      const db = load()
      const e = email.trim().toLowerCase()
      if (db.users.length > 0) return { error: { message: 'Sign-ups are closed. Ask your administrator for an account.' } }
      const id = uuid()
      const first = db.profiles.length === 0
      db.users.push({ id, email: e, hash: await hash(password) })
      db.profiles.push({ id, email: e, full_name: options?.data?.full_name ?? '', role: first ? 'admin' : 'member', active: first, created_at: new Date().toISOString() })
      save(db)
      setSession({ user: { id, email: e } })
      return { error: null }
    },
    signOut: async () => { setSession(null) },
  },
  hasUsers: () => load().users.length > 0,
  // admin-only: create an account without switching the current session
  adminCreateUser: async ({ email, password, name, role }: { email: string; password: string; name: string; role: string }) => {
    const db = load()
    if (!isAdmin(db)) return { message: 'Only admins can add members' }
    const e = email.trim().toLowerCase()
    if (db.users.some(x => x.email === e)) return { message: 'An account with this email already exists' }
    const id = uuid()
    db.users.push({ id, email: e, hash: await hash(password) })
    db.profiles.push({ id, email: e, full_name: name, role, active: true, created_at: new Date().toISOString() })
    save(db)
    return null
  },
}
