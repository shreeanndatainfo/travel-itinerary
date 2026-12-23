export type Role = 'admin' | 'member'

export interface Profile {
  id: string
  email: string
  full_name: string | null
  role: Role
  active: boolean
}

export interface MasterSpec {
  layout: 'cover' | 'planner' | 'map' | 'budget' | 'summary' | 'itinerary' | 'terms'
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
export interface Highlight { id: string; title: string; text: string }
export interface Day {
  id: string; date: string; label: string; items: Item[]
  description?: string; highlights?: Highlight[]; overnight?: string
}
export interface Hotel { id: string; destination: string; nights: string; stay: string }
export interface PaymentStep { id: string; percent: number; text: string; daysBefore?: number }
export interface CancelRule { id: string; minDays: number; maxDays?: number; charge: number }
export interface Page {
  id: string
  title: string
  masterId: string
  overrides: Partial<MasterSpec>
}
export interface TripData {
  pages: Page[]; days: Day[]; travelers?: number
  currency?: string; packagePrice?: number
  summary?: { guests?: string; room?: string; meals?: string; transport?: string }
  hotels?: Hotel[]
  inclusions?: string[]; exclusions?: string[]
  payment?: PaymentStep[]; paymentNotes?: string[]
  cancellation?: CancelRule[]; cancellationNotes?: string[]
  notesTitle?: string; notes?: string[]; closing?: string
}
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
  reg_no: string; operator: string
}
