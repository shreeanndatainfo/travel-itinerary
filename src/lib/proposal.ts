import { dayTotal } from './pricing'
import type { TripData } from './types'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const parts = (s: string) => { const [y, m, d] = s.split('-').map(Number); return { y, m, d } }

/** 22 January 2027 */
export const fmtDate = (s?: string | null) => { if (!s) return ''; const p = parts(s); return `${p.d} ${MONTHS[p.m - 1]} ${p.y}` }
/** Fri, 22 Jan */
export const fmtShort = (s?: string | null) => {
  if (!s) return ''; const p = parts(s)
  return `${DAYS[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()]}, ${p.d} ${MONTHS[p.m - 1].slice(0, 3)}`
}
export const addDays = (s: string, n: number) => {
  const p = parts(s); return new Date(Date.UTC(p.y, p.m - 1, p.d + n)).toISOString().slice(0, 10)
}
export const money = (n: number, cur = 'Rs') => `${cur} ${Math.round(n).toLocaleString('en-IN')}`

/** package price: the fixed quoted price if set, else the sum of activities + add-ons */
export const tripTotal = (d: TripData, travelers: number) =>
  d.packagePrice && d.packagePrice > 0 ? d.packagePrice : d.days.reduce((s, x) => s + dayTotal(x, travelers), 0)

export const cleanTitle = (label: string) => (/^Day \d+$/i.test(label.trim()) ? '' : label)
