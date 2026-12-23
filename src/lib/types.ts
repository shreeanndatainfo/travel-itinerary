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
  plan?: Plan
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
  created_at?: string
  updated_at?: string
}

export const uid = () => crypto.randomUUID()

export interface Agency {
  id: number; name: string; tagline: string; address: string; phone: string
  email: string; website: string; tax_id: string; logo: string
  reg_no: string; operator: string
}

// ---- master data catalog (guided package builder) ----
export type CatKind = 'destination' | 'template' | 'activity' | 'attraction' | 'hotel' | 'transport' | 'meal'
export interface CatRow { id: string; kind: CatKind; name: string; active: boolean; data: Record<string, any>; created_at: string }
export interface TemplateDay { id: string; destinationId?: string; title: string; description: string; activityIds: string[]; hotelId: string; transportId: string; mealIds: string[] }

// ---- guided package (snapshot, so later master-data edits never change a saved itinerary) ----
export interface PlanActivity { id: string; name: string; description: string; duration: string; type: 'Activity' | 'Attraction' }
export interface PlanDay {
  id: string; number: number; title: string; description: string; selected: boolean
  locationId?: string; location?: string
  activities: PlanActivity[]
  hotel: { id: string; name: string; category: string } | null
  transport: { id: string; name: string; type: string } | null
  meals: { id: string; name: string; type: string }[]
}
export interface Plan {
  ref: string
  status: 'draft' | 'shared' | 'approved'
  destinations?: { id: string; name: string; country: string }[]
  destinationId: string; destination: string; country: string
  templateId: string; template: string
  days: PlanDay[]
  notes?: string
}
