import MEALS from '../data/meals.json'
import DAYS from '../data/days.json'

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']

export const MEAL_LABEL: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
}

export type Source = { title: string; url: string }

export type Meal = {
  date: string
  meal: MealType
  venue: string
  venueType: string
  city: string
  region: string
  country: string
  ordered: string
  with: string[]
  note: string
  sources: Source[]
  image: {
    url: string
    page: string
    credit: string
    local?: string
    /** What the photo shows when it is not the meal itself. */
    shows?: 'meal' | 'visit' | 'venue'
  } | null
  dateConfidence: 'exact' | 'approximate'
  /** For places open to the public: is it still trading? Unset until checked. */
  stillOpen?: boolean
}

/** Restaurants, bars and food stands: places anyone can walk into and order. */
const PUBLIC_TYPES = new Set(['restaurant', 'bar', 'food stand'])

/**
 * Whether a reader could eat there today. "open" and "closed" once checked;
 * "public" for a public place whose status is not yet known; "private" for
 * palaces, state dinners, embassies and homes.
 */
export type Access = 'open' | 'closed' | 'public' | 'private'

export function access(m: Meal): Access {
  if (!PUBLIC_TYPES.has(m.venueType)) return 'private'
  if (m.stillOpen === true) return 'open'
  if (m.stillOpen === false) return 'closed'
  return 'public'
}

export const ACCESS_LABEL: Record<Access, string> = {
  open: 'Still open',
  closed: 'Now closed',
  public: 'Open to the public',
  private: 'Not open to the public',
}

/** Where he was on a day, when the schedule says so but no meal is known. */
export type DayPlace = { city: string; region: string; country: string; note?: string }

/** One tile: a known meal, or a day in office with no known meal. */
export type Entry =
  | ({ kind: 'meal'; id: string } & Meal)
  | ({ kind: 'day'; id: string; date: string } & Partial<DayPlace>)

export const FIRST_DAY = '2009-01-20'
export const LAST_DAY = '2017-01-20'

/** Links to a meal must survive new meals being added, so the id is its date and venue. */
const slug = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const meals: Entry[] = (MEALS as Meal[])
  .slice()
  .sort((a, b) => a.date.localeCompare(b.date) || MEAL_TYPES.indexOf(a.meal) - MEAL_TYPES.indexOf(b.meal))
  .map((m) => ({ kind: 'meal', id: `${m.date}-${slug(m.venue)}`, ...m }))

const daysWithMeal = new Set(meals.map((m) => m.date))
const places = DAYS as Record<string, DayPlace>

/** Every day from the first inauguration to the last, as ISO dates. */
function allDays(): string[] {
  const out: string[] = []
  const d = new Date(`${FIRST_DAY}T12:00:00Z`)
  const end = new Date(`${LAST_DAY}T12:00:00Z`)
  while (d <= end) {
    out.push(d.toISOString().slice(0, 10))
    d.setUTCDate(d.getUTCDate() + 1)
  }
  return out
}

export const DAYS_IN_OFFICE = allDays()

const emptyDays: Entry[] = DAYS_IN_OFFICE.filter((d) => !daysWithMeal.has(d)).map((date) => ({
  kind: 'day',
  id: `day-${date}`,
  date,
  // Every day abroad is in days.json, so a day not in it was spent in the US.
  ...(places[date] ?? { country: 'United States' }),
}))

export const ENTRIES: Entry[] = [...meals, ...emptyDays]
export const MEAL_COUNT = meals.length
export const DAYS_WITH_MEAL = daysWithMeal.size

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const monthName = (m: number) => MONTHS[m - 1]

export function longDate(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`)
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

export function shortDate(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`)
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`
}

/** Which term and day of the presidency a date falls on, e.g. "Day 1,567". */
export function dayNumber(iso: string) {
  return DAYS_IN_OFFICE.indexOf(iso) + 1
}

export function placeLine(e: { city?: string; region?: string; country?: string }) {
  if (!e.city && !e.country) return ''
  const local = e.country === 'United States' ? [e.city, e.region] : [e.city, e.country]
  return local.filter(Boolean).join(', ')
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function matches(e: Entry, q: string) {
  if (!q) return true
  const hay =
    e.kind === 'meal'
      ? [e.venue, e.city, e.region, e.country, e.ordered, e.note, e.venueType, ...e.with].join(' ')
      : [e.city, e.region, e.country, e.note ?? ''].join(' ')
  return fold(hay).includes(fold(q))
}

const uniq = (xs: (string | undefined)[]) =>
  [...new Set(xs.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b))

/** Countries where a meal is recorded, the United States first (Joe, 15 Dec). */
export const COUNTRIES = (() => {
  const all = uniq(meals.map((e) => e.country))
  return all.includes('United States') ? ['United States', ...all.filter((c) => c !== 'United States')] : all
})()
export const citiesIn = (country: string) =>
  uniq(ENTRIES.filter((e) => !country || e.country === country).map((e) => e.city))
export const VENUE_TYPES = uniq(meals.map((e) => (e.kind === 'meal' ? e.venueType : undefined)))
export const YEARS = Array.from({ length: 9 }, (_, i) => 2009 + i)

/** The site's own copy of a meal's photo when there is one, otherwise the original. */
export const photoSrc = (img: { url: string; local?: string }) =>
  img.local ? `${import.meta.env.BASE_URL}${img.local}` : img.url
