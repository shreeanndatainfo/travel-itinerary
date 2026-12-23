import type { AddonLine, Day, Item } from './types'

/** fixed = charged once per quantity; per_person = multiplied by the trip's traveler count */
export const lineTotal = (a: AddonLine, travelers: number) =>
  a.rate * (a.qty || 1) * (a.unit === 'per_person' ? Math.max(1, travelers) : 1)

export const addonTotal = (i: Item, travelers: number) =>
  (i.addons ?? []).reduce((s, a) => s + lineTotal(a, travelers), 0)

/** activity price = base cost + its add-ons, so adding an add-on changes the rate */
export const itemTotal = (i: Item, travelers: number) => (i.cost || 0) + addonTotal(i, travelers)

export const dayTotal = (d: Day, travelers: number) => d.items.reduce((s, i) => s + itemTotal(i, travelers), 0)
