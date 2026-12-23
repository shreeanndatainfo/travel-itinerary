export type Role = 'admin' | 'member'

export interface Profile {
  id: string
  email: string
  full_name: string | null
  role: Role
  active: boolean
}

export interface MasterSpec {
  layout: 'cover' | 'planner' | 'map' | 'budget'
  accent: string
  font: string
  showHeader: boolean
  showFooter: boolean
}
export interface Master { id: string; name: string; spec: MasterSpec }

export interface Addon { id: string; name: string; rate: number; unit: 'fixed' | 'per_person'; active: boolean }
export interface AddonLine { addonId: string; name: string; rate: number; unit: Addon['unit']; qty: number }

export interface Item {
  id: string
  time: string
  title: string
  place: string
  cost: number
  notes: string
  addons?: AddonLine[]
  lat?: number
  lng?: number
}
export interface Day { id: string; date: string; label: string; items: Item[] }
export interface Page {
  id: string
  title: string
  masterId: string
  overrides: Partial<MasterSpec>
}
export interface TripData { pages: Page[]; days: Day[]; travelers?: number }
export interface Trip {
  id: string
  owner_id: string
  title: string
  destination: string | null
  start_date: string | null
  end_date: string | null
  budget: number
  team_visible: boolean
  data: TripData
}

export const uid = () => crypto.randomUUID()

export interface Agency {
  id: number; name: string; tagline: string; address: string; phone: string
  email: string; website: string; tax_id: string; logo: string
}
