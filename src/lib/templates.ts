import { uid, type Master, type Page, type TripData } from './types'

export const defaultTerms = (): Partial<TripData> => ({
  currency: 'Rs',
  payment: [
    { id: uid(), percent: 30, text: 'of the package cost at the time of booking to confirm.' },
    { id: uid(), percent: 50, text: 'at least 15 days before arrival.', daysBefore: 15 },
    { id: uid(), percent: 20, text: 'balance on arrival.' },
  ],
  paymentNotes: ['Bookings are confirmed only after the advance is received.'],
  cancellation: [
    { id: uid(), minDays: 30, charge: 10 },
    { id: uid(), minDays: 15, maxDays: 29, charge: 25 },
    { id: uid(), minDays: 7, maxDays: 14, charge: 50 },
    { id: uid(), minDays: 0, maxDays: 6, charge: 100 },
  ],
  cancellationNotes: [
    'No refund for unused services once the tour has started.',
    'Refunds, if due, are processed within 15 working days.',
    'If weather, road closure or government restrictions affect the tour, alternatives will be arranged where possible; extra costs are payable by the guest.',
  ],
  closing: 'Thank you for choosing us.',
})

export const makePages = (masters: Master[], wanted: [Master['spec']['layout'], string][]): Page[] =>
  wanted.flatMap(([layout, title]) => {
    const m = masters.find(x => x.spec.layout === layout)
    return m ? [{ id: uid(), title, masterId: m.id, overrides: {} }] : []
  })

export const PAGE_SET: [Master['spec']['layout'], string][] = [
  ['summary', 'Tour Summary'], ['itinerary', 'Day-wise Itinerary'], ['terms', 'Terms & Policies'],
  ['planner', 'Activities & Costs'], ['budget', 'Budget'], ['map', 'Map'],
]

const H = (title: string, text: string) => ({ id: uid(), title, text })
const day = (date: string, label: string, description: string, overnight: string, highlights: ReturnType<typeof H>[]) =>
  ({ id: uid(), date, label, description, overnight, highlights, items: [] })

/** Sample 6N/7D Kashmir couple itinerary (structure modelled on a typical agency proposal). */
export const sampleKashmir = (masters: Master[]) => ({
  title: 'Kashmir Couple Tour · 6 Nights / 7 Days',
  destination: 'Srinagar · Gulmarg · Pahalgam',
  start_date: '2027-01-22',
  end_date: '2027-01-28',
  budget: 68000,
  data: {
    pages: makePages(masters, PAGE_SET),
    travelers: 2,
    packagePrice: 68000,
    summary: { guests: 'Couple (2 adults)', room: '1 double deluxe room', meals: 'Breakfast and dinner', transport: 'Private sedan cab' },
    hotels: [
      { id: uid(), destination: 'Srinagar', nights: '22 Jan (1 night)', stay: 'Houseboat on Dal Lake' },
      { id: uid(), destination: 'Gulmarg', nights: '23 Jan (1 night)', stay: 'Hotel in Gulmarg' },
      { id: uid(), destination: 'Pahalgam', nights: '24 and 25 Jan (2 nights)', stay: 'Resort in Pahalgam' },
      { id: uid(), destination: 'Srinagar', nights: '26 and 27 Jan (2 nights)', stay: 'Hotel in Srinagar' },
    ],
    days: [
      day('2027-01-22', 'Arrival in Srinagar', 'Pickup from Srinagar Airport and transfer to the houseboat. Relax and enjoy the evening on the water.', 'Houseboat, Dal Lake', [
        H('Dal Lake', 'famous for houseboats, shikaras and floating markets.'),
        H('Houseboat stay', 'carved walnut wood interiors and Kashmiri hospitality.'),
        H('Optional', 'a shikara ride at sunset.')]),
      day('2027-01-23', 'Srinagar to Gulmarg', 'Drive to Gulmarg (about 50 km), the "Meadow of Flowers" and Kashmir\'s best-known snow destination.', 'Hotel, Gulmarg', [
        H('Tangmarg', 'gateway to Gulmarg; in snow, a local 4x4 or chain vehicle may be needed from here.'),
        H('Gulmarg Gondola', 'one of the highest cable cars in the world (advance online booking advised).'),
        H('Snow activities', 'skiing, sledging and snow biking.')]),
      day('2027-01-24', 'Gulmarg to Pahalgam', 'Drive to Pahalgam (about 140 km, 4 to 5 hours), the "Valley of Shepherds".', 'Resort, Pahalgam', [
        H('Pampore', 'saffron fields and shops selling Kashmiri saffron and dry fruits.'),
        H('Awantipora', 'ruins of 9th century stone temples.'),
        H('Bat factories', 'Kashmir willow cricket bats made along the highway.'),
        H('Lidder River', 'scenic riverside drive into Pahalgam.')]),
      day('2027-01-25', 'Pahalgam Sightseeing', 'A full day to enjoy snow views and pine forests. A local union cab is needed for Aru Valley.', 'Resort, Pahalgam', [
        H('Betaab Valley', 'meadows and river views, known from films.'),
        H('Aru Valley', 'a quiet mountain village.'),
        H('Chandanwari', 'snow point, when the road is open.'),
        H('Pahalgam market', 'Kashmiri woollens and handicrafts.')]),
      day('2027-01-26', 'Pahalgam to Srinagar', 'Return to Srinagar and visit the gardens and temple. Republic Day security checks may cause delays or changes.', 'Hotel, Srinagar', [
        H('Mughal Gardens', 'Nishat Bagh, Shalimar Bagh, Pari Mahal and Cheshmashahi, terraced gardens overlooking Dal Lake.'),
        H('Shankaracharya Temple', 'hilltop views over the city and lake.')]),
      day('2027-01-27', 'Sonamarg Day Trip', 'About 80 km each way. Sonamarg, the "Meadow of Gold", is known for snow-covered peaks, glaciers and the Sindh River. Enjoy snow play and sledging. The visit depends on road and weather conditions.', 'Hotel, Srinagar', []),
      day('2027-01-28', 'Departure', 'Breakfast, check out and drop at Srinagar Airport. If time permits, shop for pashmina, walnut woodwork, saffron and dry fruits.', '', []),
    ],
    inclusions: ['6 nights\' accommodation as listed above', '1 double deluxe room', '6 breakfasts and 6 dinners',
      'Private sedan cab for airport pickup, drop and sightseeing as per itinerary', 'Complimentary shikara ride, 1 hour'],
    exclusions: ['Airfare or train fare', 'Lunch, snacks and beverages', 'Gondola tickets, pony rides, skiing, sledging and entry fees',
      'Local union cabs in Pahalgam, Gulmarg or Sonamarg, and snow-chain vehicle charges',
      'Travel insurance, personal expenses, tips and anything not listed under inclusions'],
    notesTitle: 'Winter Travel Notes',
    notes: ['Carry heavy woollens, gloves, a cap and waterproof shoes with good grip.',
      'Snowfall can delay flights and close roads, so the day plan may be adjusted.',
      'Carry a valid photo ID. Postpaid SIM cards work in J&K; most prepaid SIMs from outside do not.'],
    ...defaultTerms(),
  } as TripData,
})
