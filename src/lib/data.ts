import MEALS from '../data/meals.json'
import DAYS from '../data/days.json'
import HIGHLIGHTS from '../data/highlights.json'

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
    page?: string
    credit: string
    local?: string
    /** What the photo shows when it is not the meal itself. */
    shows?: 'meal' | 'visit' | 'venue' | 'area' | 'like'
    /**
     * Sentence before the credit when the default line for `shows` is not
     * specific enough, e.g. "The restaurant today, not from the visit."
     */
    caption?: string
    /** Added to the app's copy of the data by scripts/app-photos.mjs. */
    licence?: string
    licenceUrl?: string
    /** A fill-in from another day or place, to swap for a real one if found. */
    standIn?: boolean
  } | null
  /** App only: what a photo left out of the app would have added to storyScore. */
  photoRank?: number
  dateConfidence: 'exact' | 'approximate'
  /** For places open to the public: is it still trading? Unset until checked. */
  stillOpen?: boolean
  /** How we know, e.g. "Closed in 2020." */
  openNote?: string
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
  public: 'Open to the public when he went; not yet confirmed open now',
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

/**
 * Links to a meal must survive new meals being added, so the id is its date and venue.
 * Two meals at one venue on one day used to share that id. The first of them, in
 * the same order as before (breakfast, then lunch, dinner, snack), is what an old
 * link opened, so it keeps the id. Each later meal gets its own, with the meal
 * name on the end.
 */
const slug = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const seenIds = new Map<string, number>()
const meals: Entry[] = (MEALS as Meal[])
  .slice()
  .sort((a, b) => a.date.localeCompare(b.date) || MEAL_TYPES.indexOf(a.meal) - MEAL_TYPES.indexOf(b.meal))
  .map((m) => {
    const base = `${m.date}-${slug(m.venue)}`
    const n = seenIds.get(base) ?? 0
    seenIds.set(base, n + 1)
    const id = n === 0 ? base : `${base}-${m.meal}${n > 1 ? `-${n + 1}` : ''}`
    return { kind: 'meal', id, ...m }
  })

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

export type MealEntry = Extract<Entry, { kind: 'meal' }>

/** Every meal in date order, without the empty days. */
export const MEALS_ONLY = meals as MealEntry[]
export const MEAL_BY_ID = new Map(MEALS_ONLY.map((m) => [m.id, m]))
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
  if (e.country === 'United States') {
    // A day with no city was spent in the United States. Name the country,
    // rather than leaving the card blank. A city still reads as "City, State".
    const local = [e.city, e.region].filter(Boolean).join(', ')
    return local || 'United States'
  }
  if (!e.city && !e.country) return ''
  return [e.city, e.country].filter(Boolean).join(', ')
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function entryHay(e: Entry) {
  const raw =
    e.kind === 'meal'
      ? [e.venue, e.city, e.region, e.country, e.ordered, e.note, e.venueType, ...e.with].join(' ')
      : [e.city, e.region, e.country, e.note ?? ''].join(' ')
  return fold(raw).replace(/\s+/g, ' ')
}

/**
 * The text we actually look for. Repeated spaces count as one. "dc" and
 * "washington dc" mean Washington, and "nyc" means New York, which is how
 * those places are written on the page.
 */
export function searchQuery(raw: string) {
  let s = fold(raw).trim().replace(/\s+/g, ' ')
  if (!s) return ''
  s = s.replace(/\bwashington\s*,?\s*d\.?\s*c\.?(?![a-z0-9])/g, 'washington')
  s = s.replace(/\bd\.?\s*c\.?(?![a-z0-9])/g, 'washington')
  s = s.replace(/\bnyc\b/g, 'new york')
  s = s.replace(/\bu\.?k\.?(?![a-z0-9])/g, 'united kingdom')
  s = s.replace(/\busa\b/g, 'united states')
  return s.replace(/\s+/g, ' ').trim()
}

/** A trailing s, for a word long enough that "fries" does not become "frie" inside "fried". */
function singular(q: string) {
  const parts = q.split(' ')
  const last = parts[parts.length - 1]
  if (last.length < 5 || !last.endsWith('s') || last.endsWith('ss')) return null
  if (last.endsWith('us') && !last.endsWith('ous')) return null
  parts[parts.length - 1] = last.slice(0, -1)
  return parts.join(' ')
}

/** "icecream" and "hotdog": one missing space or hyphen, in a single typed word. */
function missingSpace(hay: string, q: string) {
  if (q.includes(' ') || q.length < 6) return false
  for (let i = 3; i <= q.length - 3; i++) {
    const a = q.slice(0, i)
    const b = q.slice(i)
    if (hay.includes(`${a} ${b}`) || hay.includes(`${a}-${b}`)) return true
  }
  return false
}

/**
 * "burgers" also matches a word that is "burger" or ends with it, so
 * cheeseburger and hamburger count. The stem has to end a word: "fries"
 * must not match "fried".
 */
function pluralHit(hay: string, q: string) {
  const stem = singular(q)
  if (!stem) return false
  if (missingSpace(hay, stem)) return true
  const last = stem.split(' ').pop()!
  const prefix = stem.slice(0, Math.max(0, stem.length - last.length)).trim()
  if (prefix && !hay.includes(prefix)) return false
  const words = hay.match(/[a-z0-9]+/g) ?? []
  return words.some((w) => w === last || (last.length >= 4 && w.endsWith(last)))
}

export function matches(e: Entry, q: string) {
  const query = searchQuery(q)
  if (!query) return true
  const hay = entryHay(e)
  // Three letters or fewer have to start a word, or they turn up everywhere.
  if (query.length <= 3) return new RegExp(`(^|[^a-z0-9])${literal(query)}`).test(hay)
  if (hay.includes(query) || missingSpace(hay, query)) return true
  return pluralHit(hay, query)
}

const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * How well a meal answers a search. 3: the words are the place. 2: the food or
 * the company. 1: they are in the note. 0: only part of a longer word, so
 * London comes before Londonderry. "burger" still counts inside cheeseburger.
 */
export function searchTier(e: Entry, q: string) {
  const query = searchQuery(q)
  if (!query || e.kind !== 'meal') return 0
  const word = `${literal(singular(query) ?? query)}(s|es)?(?![a-z0-9])`
  const whole = new RegExp(`(^|[^a-z0-9])${word}`)
  if (whole.test(fold([plainVenue(e), e.city, e.region, e.country].join(' | ')))) return 3
  if (whole.test(fold([e.venueType, ...e.with].join(' | ')))) return 2
  if (new RegExp(query.length > 3 ? word : `(^|[^a-z0-9])${word}`).test(fold(e.ordered ?? ''))) return 2
  return whole.test(entryHay(e)) ? 1 : 0
}

const uniq = (xs: (string | undefined)[]) =>
  [...new Set(xs.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b))

/** Somebody reported the food. A note that nobody did is not an answer. */
export const hasDish = (m: Meal) => Boolean(m.ordered) && !/dishes (were )?not reported/i.test(m.ordered)

/** A meal at a place the reader could go to: confirmed still open. */
export const canEatAt = (e: Entry) => e.kind === 'meal' && access(e) === 'open'

/** Confirmed open, or not confirmed either way. The "places you can eat at" box keeps both (Joe, 20 Dec). */
export const mayEatAt = (e: Entry) => e.kind === 'meal' && (access(e) === 'open' || access(e) === 'public')

/** The site's own copy of a meal's photo when there is one, otherwise the original. */
export const photoSrc = (img: { url: string; local?: string }) =>
  img.local ? `${import.meta.env.BASE_URL}${img.local}` : img.url

/**
 * A few words on the card when the photograph is not of this visit:
 * a picture of the place, or Obama there on another day.
 */
export function photoBadge(img: { shows?: string; credit: string; standIn?: boolean } | null): string | null {
  if (!img) return null
  if (img.shows === 'venue') return 'The place'
  if (img.shows === 'area') return 'Nearby'
  if (img.shows === 'like') return 'Similar dish'
  if (img.credit.startsWith('From an earlier visit')) return 'Earlier visit'
  if (img.credit.startsWith('From a later visit')) return 'Later visit'
  if (img.standIn && img.shows !== 'visit') return 'Another day'
  return null
}

/** The photo in words. Never claims the place or the visit when it shows neither. */
export function photoAlt(m: MealEntry, place: string): string {
  const img = m.image
  if (img?.shows === 'venue') return `${m.venue}, the place, not from the visit`
  if ((img?.standIn || img?.shows === 'area') && img.caption) return img.caption
  return `${m.venue}, ${place}`
}

/** The sentence before the credit link. Empty when the credit stands alone. */
export function photoCaption(img: { shows?: string; caption?: string }): string {
  if (img.caption) return img.caption.endsWith(' ') ? img.caption : `${img.caption} `
  if (img.shows === 'visit') return 'From the same visit, not the meal itself. '
  if (img.shows === 'venue') return 'The venue, not the meal itself. '
  return ''
}

/**
 * A meal at a place confirmed open, whatever the filters say (Joe, 20 Dec).
 * The place is drawn first, so one he kept going back to is no likelier. Only
 * visits where somebody reported the food, so it never lands on a blank.
 */
export function randomOpenMeal(not?: string): MealEntry {
  const byPlace = new Map<string, MealEntry[]>()
  for (const m of MEALS_ONLY) {
    const place = `${m.venue}|${m.city}`
    if (canEatAt(m) && hasDish(m) && place !== not) byPlace.set(place, [...(byPlace.get(place) ?? []), m])
  }
  const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]
  return pick(pick([...byPlace.values()]))
}

/** Places, not meals: how many different spots a reader could still walk into. */
export const OPEN_PLACES = new Set(MEALS_ONLY.filter(canEatAt).map((m) => `${m.venue}|${m.city}`)).size

/** True when the photograph is of Obama at this very visit. */
const ownPhoto = (m: MealEntry) => Boolean(m.image) && !photoBadge(m.image) && m.image!.shows !== 'visit'

const PICKED = new Map((HIGHLIGHTS as string[]).map((id, i) => [id, i]))

/**
 * How good a story a meal is. The hand-picked ones come first, in order, then
 * meals with a photo of the visit and a dish, then the rest. Used for the
 * starting order of the grid and to pick one meal for a birthday.
 */
export function storyScore(m: MealEntry) {
  const pick = PICKED.get(m.id)
  if (pick != null) return 1000 - pick
  return (
    (__APP__ && m.photoRank ? m.photoRank : ownPhoto(m) ? 4 : m.image?.shows === 'visit' ? 2 : m.image ? 1 : 0) +
    (m.ordered ? 3 : 0) +
    (access(m) !== 'private' ? 3 : 0) +
    (access(m) === 'open' ? 1 : 0)
  )
}

/** The hand-picked meals that open the front page. */
export const isPicked = (e: Entry) => PICKED.has(e.id)

/** Foods that make two meals alike. */
const FOODS = [/burger/, /pizza/, /ice cream|gelato|custard/, /shave ice/, /barbecue|bbq|\bribs?\b|brisket/, /taco|burrito|enchilada/, /sushi|sashimi/, /hot dog|half-smoke|chili dog/, /\bpies?\b/, /steak|ribeye/, /lobster|crab|oyster|shrimp/, /sandwich|hoagie|cheesesteak|\bsub\b/, /fried chicken|wings/, /doughnut|donut|pastr/, /pancake|waffle|eggs/]
const foodsOf = (m: Meal) => FOODS.filter((re) => re.test(fold(m.ordered ?? '')))
/** Company on too many meals to mean anything. */
const FAMILY = /michelle|malia|sasha|famil|friends|staff|aides/i

/** Meals a reader of this one may want next: the same food, company or place. Always with a photo. */
export function moreLike(m: MealEntry, n = 4): MealEntry[] {
  const foods = foodsOf(m)
  const company = m.with.filter((w) => !FAMILY.test(w))
  const score = (x: MealEntry) =>
    foodsOf(x).filter((f) => foods.includes(f)).length * 5 +
    Math.min(2, x.with.filter((w) => company.includes(w)).length) * 4 +
    (x.city === m.city && x.region === m.region ? 3 : x.country === m.country && m.country !== 'United States' ? 3 : 0) +
    (x.country !== 'United States' && m.country !== 'United States' ? 3 : 0) +
    (x.venueType === m.venueType ? 2 : 0) +
    (PICKED.has(x.id) ? 3 : storyScore(x) * 0.2)
  const seen = new Set([plainVenue(m)])
  return MEALS_ONLY.filter((x) => x !== m && x.image)
    .map((x) => ({ x, s: score(x) }))
    .sort((a, b) => b.s - a.s)
    .filter(({ x }) => !seen.has(plainVenue(x)) && seen.add(plainVenue(x)))
    .slice(0, n)
    .map(({ x }) => x)
}

/** "The White House (East Room)" is "The White House" in a headline. */
export const plainVenue = (m: Meal) => m.venue.replace(/\s*\([^)]*\)/g, '')

const TO_GO = /\bto go\b|take-?out|carry-?out|\bbought\b/i

/**
 * The headline, after "Obama". It claims no more than the record does. At an
 * official event the sources often say only that he was there. Food to go was
 * not eaten at the counter. A snack is a stop.
 */
export function wentTo(m: Meal) {
  const venue = plainVenue(m).replace(/^The (?=White House)/, 'the ')
  if (access(m) === 'private') return `was at ${venue}`
  if (m.meal === 'snack') return `stopped at ${venue}`
  return TO_GO.test(m.ordered ?? '') ? `got ${m.meal} from ${venue}` : `had ${m.meal} at ${venue}`
}

/** "On 26 June", or "Around 26 June" when the sources do not fix the day. */
export const onDay = (m: Meal, day: string) => `${m.dateConfidence === 'approximate' ? 'Around' : 'On'} ${day}`
