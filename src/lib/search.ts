import CUISINES from '../data/cuisines.json'
import { MEALS_ONLY, monthName, plainVenue, storyScore, type Entry, type MealEntry } from './data'

/**
 * What the search box understands (Joe, 21 Dec): every word on its own, dates,
 * continents and regions, other names for places and food, kinds of cooking,
 * and near-miss spellings.
 *
 * A search becomes a list of terms, and a meal has to answer all of them. Each
 * term scores a meal: 3 the place, 2 the food or the company, 1 the note,
 * 0 only part of a longer word, and -1 not at all.
 */
type Term = { said: string; score: (e: Entry) => number; loose?: boolean }

/** Lower case, no accents or apostrophes, single spaces: "Ben's" is "bens". */
export const plain = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’‘`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

/* ---------- the text of a meal ---------- */

type Hay = { place: string; food: string; note: string }
const hays = new WeakMap<Entry, Hay>()

function hay(e: Entry): Hay {
  const had = hays.get(e)
  if (had) return had
  // The bar keeps a phrase from running across two fields.
  const join = (xs: (string | undefined)[]) => ` ${xs.map((x) => plain(x ?? '')).join(' | ')} `
  const h =
    e.kind === 'meal'
      ? { place: join([e.venue, e.city, e.region, e.country]), food: join([e.ordered, e.venueType, ...e.with]), note: join([e.note]) }
      : { place: join([e.city, e.region, e.country]), food: ' ', note: join([e.note]) }
  hays.set(e, h)
  return h
}

/** A trailing s, for a word long enough that "fries" does not become "frie" inside "fried". */
function singular(w: string) {
  if (w.length < 5 || !w.endsWith('s') || w.endsWith('ss')) return null
  if (w.endsWith('us') && !w.endsWith('ous')) return null
  return w.slice(0, -1)
}

/** The word or phrase itself, or its plural or singular. */
function whole(text: string, phrase: string) {
  if (text.includes(` ${phrase} `) || text.includes(` ${phrase}s `) || text.includes(` ${phrase}es `)) return true
  const one = singular(phrase)
  return Boolean(one) && text.includes(` ${one} `)
}

/** "icecream" and "hotdog": one missing space in a single typed word. */
function missingSpace(text: string, w: string) {
  if (w.length < 6) return false
  for (let i = 3; i <= w.length - 3; i++) if (text.includes(`${w.slice(0, i)} ${w.slice(i)}`)) return true
  return false
}

const best = (e: Entry, hit: (text: string) => boolean) => {
  const h = hay(e)
  return hit(h.place) ? 3 : hit(h.food) ? 2 : hit(h.note) ? 1 : -1
}

/** Every word on the site, with how many meals use it. */
const VOCAB = new Map<string, number>()
for (const m of MEALS_ONLY) {
  const h = hay(m)
  for (const w of new Set(`${h.place}${h.food}${h.note}`.split(/[ |]+/))) if (w) VOCAB.set(w, (VOCAB.get(w) ?? 0) + 1)
}

/** An ordinary word. */
function wordTerm(w: string): Term {
  const one = singular(w)
  const part = (text: string) => {
    // Three letters or fewer have to start a word, or they turn up everywhere.
    // A short word that is itself on the site ("pie") means only that word.
    if (w.length <= 3) return !VOCAB.has(w) && text.includes(` ${w}`)
    if (text.includes(w) || missingSpace(text, w)) return true
    // "burgers" counts cheeseburger. The stem has to end the word: "fries" is not "fried".
    return Boolean(one) && (text.includes(`${one} `) || missingSpace(text, one!))
  }
  return {
    said: w,
    loose: true,
    score: (e) => {
      const full = best(e, (t) => whole(t, w))
      if (full >= 0) return full
      // In the food, part of a word is as good: "burger" in "cheeseburger".
      const h = hay(e)
      if (part(h.food)) return w.length > 3 ? 2 : 0
      return part(h.place) || part(h.note) ? 0 : -1
    },
  }
}

/** Any of several words or phrases. */
const anyOf = (said: string, phrases: string[], extra?: (e: Entry) => number): Term => ({
  said,
  score: (e) => Math.max(extra ? extra(e) : -1, best(e, (t) => phrases.some((p) => whole(t, p)))),
})

/** The name of a place or person. "Mexico" is not "New Mexico". */
const nameTerm = (name: string): Term => ({
  said: name,
  score: (e) => best(e, (t) => whole(t.split(`new ${name} `).join('| '), name)),
})

const only = (said: string, test: (e: Entry) => number | boolean): Term => ({
  said,
  score: (e) => {
    const r = test(e)
    return typeof r === 'number' ? r : r ? 3 : -1
  },
})

/* ---------- places ---------- */

const EAST_ASIA = ['Japan', 'China', 'South Korea']
const SOUTHEAST_ASIA = ['Indonesia', 'Singapore', 'Malaysia', 'Philippines', 'Vietnam', 'Laos', 'Cambodia', 'Myanmar', 'Thailand']
const SOUTH_ASIA = ['India', 'Afghanistan']
const MIDDLE_EAST = ['Saudi Arabia', 'Israel', 'Palestinian Territories', 'Jordan', 'Turkey', 'Egypt', 'Iraq']
const SCANDINAVIA = ['Norway', 'Sweden', 'Denmark']
const EAST_EUROPE = ['Czech Republic', 'Poland', 'Estonia', 'Russia']
const EUROPE = ['United Kingdom', 'Ireland', 'France', 'Germany', 'Italy', 'Portugal', 'Netherlands', 'Belgium', 'Greece', ...SCANDINAVIA, ...EAST_EUROPE]
const CENTRAL_AMERICA = ['El Salvador', 'Costa Rica', 'Panama']
const SOUTH_AMERICA = ['Brazil', 'Chile', 'Colombia', 'Argentina', 'Peru']
const CARIBBEAN = ['Trinidad and Tobago', 'Cuba', 'Puerto Rico']
const AFRICA = ['Ghana', 'Senegal', 'South Africa', 'Tanzania', 'Kenya', 'Ethiopia', 'Egypt']

const NEW_ENGLAND = ['Massachusetts', 'Maine', 'Vermont', 'New Hampshire', 'Rhode Island', 'Connecticut']
const MIDWEST = ['Illinois', 'Iowa', 'Ohio', 'Michigan', 'Wisconsin', 'Minnesota', 'Indiana', 'Missouri', 'Kansas', 'Nebraska', 'North Dakota', 'South Dakota']
const SOUTH = ['Alabama', 'Florida', 'Georgia', 'Louisiana', 'Mississippi', 'North Carolina', 'South Carolina', 'Tennessee', 'Texas', 'Virginia', 'Arkansas', 'Kentucky']
const SOUTHWEST = ['Arizona', 'New Mexico', 'Nevada', 'Texas', 'Oklahoma', 'Utah']
const EAST_COAST = [...NEW_ENGLAND, 'New York', 'New Jersey', 'Pennsylvania', 'Delaware', 'Maryland', 'District of Columbia', 'Virginia', 'North Carolina', 'South Carolina', 'Georgia', 'Florida']
const NORTHWEST = ['Washington', 'Oregon']

/** In one of these countries or US states, whatever the page says in words. */
const inside = (e: Entry, places: string[]) =>
  places.includes(e.country ?? '') || (e.country === 'United States' && places.includes(e.region ?? ''))

type Region = { name: string; places: string[]; also?: string[]; /** Listed after the rest. */ then?: string[] }
const REGIONS: Region[] = [
  { name: 'Asia', places: [...EAST_ASIA, ...SOUTHEAST_ASIA, ...SOUTH_ASIA], then: MIDDLE_EAST.filter((c) => c !== 'Egypt') },
  { name: 'East Asia', places: EAST_ASIA },
  { name: 'Southeast Asia', places: SOUTHEAST_ASIA, also: ['south east asia'] },
  { name: 'South Asia', places: SOUTH_ASIA },
  { name: 'Middle East', places: MIDDLE_EAST, also: ['mideast'] },
  { name: 'Europe', places: EUROPE },
  { name: 'Eastern Europe', places: EAST_EUROPE },
  { name: 'Scandinavia', places: SCANDINAVIA, also: ['nordic', 'nordics'] },
  { name: 'Africa', places: AFRICA },
  { name: 'South America', places: SOUTH_AMERICA },
  { name: 'Central America', places: CENTRAL_AMERICA },
  { name: 'Latin America', places: ['Mexico', ...CENTRAL_AMERICA, ...SOUTH_AMERICA, 'Cuba', 'Puerto Rico'] },
  { name: 'North America', places: ['United States', 'Canada', 'Mexico', ...CENTRAL_AMERICA, ...CARIBBEAN] },
  { name: 'Caribbean', places: CARIBBEAN, also: ['west indies'] },
  { name: 'Oceania', places: ['Australia', 'New Zealand'], also: ['australasia'] },
  { name: 'New England', places: NEW_ENGLAND },
  { name: 'Midwest', places: MIDWEST, also: ['mid west', 'midwestern'] },
  { name: 'The South', places: SOUTH, also: ['deep south', 'southern states', 'american south', 'southeast'] },
  { name: 'Southwest', places: SOUTHWEST },
  { name: 'Northeast', places: [...NEW_ENGLAND, 'New York', 'New Jersey', 'Pennsylvania'] },
  { name: 'West Coast', places: ['California', ...NORTHWEST] },
  { name: 'East Coast', places: EAST_COAST },
  { name: 'Pacific Northwest', places: NORTHWEST, also: ['northwest'] },
]

// Guides and search use the same country lists, including secondary matches in Asia.
export const CONTINENTS = REGIONS.filter(r =>
  ['Africa', 'Asia', 'Europe', 'North America', 'Oceania', 'South America'].includes(r.name)
).map(r => ({ name: r.name, countries: [...r.places, ...(r.then ?? [])] }))

const STATES: Record<string, string> = {
  al: 'Alabama', ak: 'Alaska', az: 'Arizona', ar: 'Arkansas', ca: 'California', co: 'Colorado', ct: 'Connecticut', de: 'Delaware',
  dc: 'District of Columbia', fl: 'Florida', ga: 'Georgia', hi: 'Hawaii', id: 'Idaho', il: 'Illinois', in: 'Indiana', ia: 'Iowa',
  ks: 'Kansas', ky: 'Kentucky', me: 'Maine', md: 'Maryland', ma: 'Massachusetts', mi: 'Michigan', mn: 'Minnesota', ms: 'Mississippi',
  mo: 'Missouri', mt: 'Montana', ne: 'Nebraska', nv: 'Nevada', nh: 'New Hampshire', nj: 'New Jersey', nm: 'New Mexico', ny: 'New York',
  nc: 'North Carolina', nd: 'North Dakota', oh: 'Ohio', ok: 'Oklahoma', or: 'Oregon', pa: 'Pennsylvania', pr: 'Puerto Rico',
  ri: 'Rhode Island', sc: 'South Carolina', sd: 'South Dakota', tn: 'Tennessee', tx: 'Texas', ut: 'Utah', vt: 'Vermont', va: 'Virginia',
  wa: 'Washington', wv: 'West Virginia', wi: 'Wisconsin', wy: 'Wyoming',
}
/** Two letters that are also words. They mean the state only when typed alone. */
const ALSO_WORDS = new Set(['al', 'de', 'hi', 'id', 'in', 'ma', 'me', 'oh', 'ok', 'or', 'pa', 'co', 'mi'])

/** Real places with no meal on record. Never "corrected" into somewhere else: Iceland is not a misspelt Ireland. */
const NOT_VISITED = new Set(
  ('iceland switzerland austria spain finland scotland hungary romania bulgaria serbia croatia slovenia slovakia ukraine belarus lithuania latvia moldova albania ' +
    'malta cyprus luxembourg monaco iran iraq syria lebanon kuwait qatar oman yemen dubai bahrain pakistan bangladesh nepal bhutan mongolia taiwan ' +
    'nigeria uganda rwanda sudan somalia zambia zimbabwe botswana namibia angola mali niger chad gabon cameroon morocco algeria tunisia libya egypt ' +
    'venezuela ecuador bolivia uruguay paraguay guyana guatemala honduras nicaragua belize jamaica haiti bahamas barbados bermuda fiji samoa tonga ' +
    'utah idaho montana wyoming nebraska oklahoma arkansas kentucky dakota carolina').split(' '),
)

/* ---------- words that mean other words ---------- */

const CUISINE = new Map(Object.entries(CUISINES as Record<string, string[]>).map(([k, v]) => [k, new Set(v.map(plain))]))
const cooks = (e: Entry, kind: string) => e.kind === 'meal' && [plain(plainVenue(e)), plain(e.venue.split(',')[0])].some((v) => CUISINE.get(kind)!.has(v))

/** Kinds of cooking: the places that serve it, and dishes whose description says so. */
const FOODS: { said: string; ask: string[]; words: string[]; cuisine?: string }[] = [
  { said: 'Barbecue', ask: ['barbecue', 'barbecues', 'bbq', 'bbqs', 'barbeque', 'bar b q', 'bar b que'], words: ['barbecue', 'barbecued', 'bbq', 'barbeque', 'smokehouse', 'baby back ribs', 'brisket'], cuisine: 'barbecue' },
  { said: 'Doughnuts', ask: ['donut', 'donuts', 'doughnut', 'doughnuts'], words: ['donut', 'doughnut'] },
  { said: 'Pizza', ask: ['pizza', 'pizzas', 'pizzeria'], words: ['pizza', 'pizzeria'], cuisine: 'pizza' },
  { said: 'Ice cream', ask: ['ice cream', 'ice creams', 'icecream', 'gelato', 'soft serve'], words: ['ice cream', 'gelato', 'soft serve', 'custard', 'sundae'] },
  { said: 'Hot dogs', ask: ['hot dog', 'hot dogs', 'hotdog', 'hotdogs', 'chili dog', 'chili dogs'], words: ['hot dog', 'chili dog', 'coney', 'cheese coney'] },
  { said: 'Sushi', ask: ['sushi', 'sashimi'], words: ['sushi', 'sashimi'] },
  { said: 'Seafood', ask: ['seafood', 'shellfish'], words: ['seafood', 'lobster', 'crab', 'crabs', 'oyster', 'shrimp', 'crawfish', 'clam', 'clams', 'mussels', 'scallop'], cuisine: 'seafood' },
  { said: 'Fish', ask: ['fish'], words: ['fish', 'tuna', 'salmon', 'grouper', 'swordfish', 'mahi mahi', 'yellowtail', 'cod', 'halibut', 'trout', 'bass'] },
  { said: 'Sandwiches', ask: ['sandwich', 'sandwiches'], words: ['sandwich', 'hoagie', 'cheesesteak', 'po boy', 'poboy', 'poboys', 'reuben', 'sub'] },
  { said: 'Steak', ask: ['steak', 'steaks'], words: ['steak', 'steakhouse', 'ribeye', 'tenderloin', 'sirloin', 'prime filet'], cuisine: 'steakhouse' },
  { said: 'Steakhouses', ask: ['steakhouse', 'steakhouses', 'steak house'], words: ['steakhouse'], cuisine: 'steakhouse' },
  { said: 'Dessert', ask: ['dessert', 'desserts', 'pudding', 'sweets'], words: ['dessert', 'pie', 'cake', 'cheesecake', 'ice cream', 'gelato', 'custard', 'sundae', 'cookie', 'shave ice', 'snow cone', 'strudel', 'cannoli', 'tres leches', 'kringle'] },
  { said: 'Noodles', ask: ['noodle', 'noodles'], words: ['noodle', 'ramen', 'pho', 'bun cha', 'udon', 'soba'] },
  { said: 'Pasta', ask: ['pasta', 'spaghetti'], words: ['pasta', 'spaghetti', 'torchio', 'ravioli', 'agnolotti', 'gnocchi'] },
  { said: 'Tacos', ask: ['taco', 'tacos'], words: ['taco'] },
  { said: 'Soda', ask: ['soda', 'pop', 'soft drink', 'soft drinks', 'coke', 'fizzy drink'], words: ['soda', 'soft drink', 'coke', 'varsity orange', 'materva'] },
  { said: 'Shave ice', ask: ['shave ice', 'shaved ice', 'snow cone', 'snow cones', 'snowball'], words: ['shave ice', 'snow cone', 'snowbama', 'water ice'] },
  { said: 'Beer', ask: ['beer', 'beers', 'ale', 'lager', 'pint', 'pints'], words: ['beer', 'ale', 'guinness', 'bud light', 'miller lite', 'lager'] },
  { said: 'Alcohol', ask: ['alcohol', 'drinks', 'cocktail', 'cocktails', 'booze'], words: ['beer', 'wine', 'guinness', 'bud light', 'miller lite', 'ale', 'martini', 'margarita', 'cocktail', 'sake', 'champagne', 'bourbon', 'whiskey', 'vodka', 'ketel one'] },
  { said: 'Fast food', ask: ['fast food', 'junk food', 'takeaway chain'], words: ['fast food'], cuisine: 'fast food' },
  { said: 'Diners', ask: ['diner', 'diners'], words: ['diner'], cuisine: 'diner' },
  { said: 'Delis', ask: ['deli', 'delis', 'delicatessen', 'jewish deli'], words: ['deli', 'delicatessen'], cuisine: 'deli' },
  { said: 'Fine dining', ask: ['fine dining', 'fancy', 'michelin', 'tasting menu'], words: ['tasting menu'], cuisine: 'fine dining' },
  { said: 'Soul food', ask: ['soul food', 'southern food', 'southern'], words: ['soul food', 'fried chicken', 'collard greens', 'gumbo'], cuisine: 'southern' },
  { said: 'Cajun and Creole', ask: ['cajun', 'creole', 'cajun and creole', 'creole food', 'cajun food'], words: ['cajun', 'creole', 'gumbo', 'jambalaya', 'po boy', 'poboy', 'poboys'], cuisine: 'cajun' },
  ...['italian', 'french', 'japanese', 'korean', 'chinese', 'vietnamese', 'indian', 'asian', 'mexican', 'cuban', 'puerto rican', 'greek', 'irish', 'scandinavian', 'hawaiian'].map((c) => ({
    said: `${c.replace(/\b[a-z]/g, (x) => x.toUpperCase())} food`,
    ask: [c, `${c} food`, `${c} restaurant`, `${c} restaurants`],
    words: [],
    cuisine: c,
  })),
]

/** A cuisine word also counts when the dish or the venue's name says it. The note does not: "the Japanese prime minister" is not a dish. */
const foodTerm = (f: (typeof FOODS)[number]): Term => {
  const words = f.words.length ? f.words : [f.cuisine!]
  return {
    said: f.said.toLowerCase(),
    score: (e) => {
      if (f.cuisine && cooks(e, f.cuisine)) return 3
      const s = best(e, (t) => words.some((w) => whole(t, w)))
      return f.words.length || s >= 2 ? s : -1
    },
  }
}

/** Holidays, by the word or by the day. */
const DAYS_OUT: { said: string; ask: string[]; on: string[]; words: string[] }[] = [
  { said: 'Christmas', ask: ['christmas', 'xmas', 'christmas day', 'christmas eve'], on: ['12-24', '12-25'], words: ['christmas'] },
  { said: 'New Year’s Eve', ask: ['new years', 'new year', 'new years eve', 'new years day'], on: ['12-31', '01-01'], words: ['new years eve', 'new years day'] },
  { said: 'Valentine’s Day', ask: ['valentine', 'valentines', 'valentines day', 'valentine day'], on: ['02-14'], words: ['valentine', 'valentines'] },
  { said: 'St Patrick’s Day', ask: ['st patricks day', 'st patricks', 'saint patricks day', 'st paddys day'], on: ['03-17'], words: ['st patricks', 'saint patricks'] },
  { said: 'Fourth of July', ask: ['fourth of july', '4th of july', 'independence day'], on: ['07-04'], words: ['fourth of july', 'independence day'] },
  { said: 'Halloween', ask: ['halloween'], on: ['10-31'], words: ['halloween'] },
  { said: 'Thanksgiving', ask: ['thanksgiving'], on: [], words: ['thanksgiving'] },
]

const MEALS = ['breakfast', 'lunch', 'dinner', 'snack']

/** What a phrase means when it is not simply the words. The longest phrase wins. */
const MEANS = new Map<string, Term>()
const add = (asks: string[], term: Term) => asks.forEach((a) => MEANS.set(plain(a), term))

// Names first, so that anything set by hand below replaces them.
const uniq = (xs: (string | undefined)[]) => [...new Set(xs.filter((x): x is string => Boolean(x)))]
const COUNTRIES = uniq(MEALS_ONLY.map((m) => m.country))
const US_STATES = uniq(MEALS_ONLY.filter((m) => m.country === 'United States').map((m) => m.region))
const CITIES = uniq(MEALS_ONLY.map((m) => m.city))
const PEOPLE = uniq(MEALS_ONLY.flatMap((m) => m.with)).filter((p) => /^[A-Z]\S* .*[A-Z]/.test(p) && !/leaders|members|corps|legislators|caucus|families|faith/i.test(p))
for (const n of [...PEOPLE, ...CITIES, ...US_STATES, ...COUNTRIES]) add([n], nameTerm(plain(n)))

for (const r of REGIONS)
  add([r.name, ...(r.also ?? [])], only(r.name.toLowerCase(), (e) => (inside(e, r.places) ? 3 : r.then && inside(e, r.then) ? 2 : -1)))
for (const [code, name] of Object.entries(STATES)) if (US_STATES.includes(name)) add([code], only(code, (e) => e.country === 'United States' && e.region === name))

const country = (asks: string[], name: string) => add(asks, { ...nameTerm(plain(name)), said: asks[0] })
add(['us', 'usa', 'u s', 'u s a', 'america', 'united states of america', 'the states'], only('america', (e) => e.country === 'United States'))
country(['uk', 'u k', 'britain', 'great britain'], 'United Kingdom')
add(['england', 'english'], only('england', (e) => e.country === 'United Kingdom' && !/wales|ireland/i.test(e.region ?? '') && e.city !== 'Cardiff'))
country(['turkiye'], 'Turkey')
country(['czechia'], 'Czech Republic')
country(['burma'], 'Myanmar')
country(['trinidad', 'tobago'], 'Trinidad and Tobago')
add(['holland'], anyOf('holland', ['netherlands', 'the hague']))
add(['palestine', 'west bank'], only('palestine', (e) => e.country === 'Palestinian Territories'))
add(['uae', 'emirates', 'abu dhabi'], anyOf('uae', ['uae', 'united arab emirates', 'emirates', 'abu dhabi', 'mohammed bin zayed']))
add(['abroad', 'overseas', 'outside the us', 'foreign'], only('abroad', (e) => Boolean(e.country) && e.country !== 'United States'))
add(['dc', 'd c', 'washington dc', 'washington d c'], only('washington dc', (e) => e.region === 'District of Columbia'))
add(['washington state'], only('washington state', (e) => e.region === 'Washington'))
add(['nyc', 'new york city'], only('new york city', (e) => e.region === 'New York' && (e.city === 'New York' || e.city === 'Brooklyn')))
add(['la', 'l a'], only('los angeles', (e) => e.region === 'California' && /^(Los Angeles|Beverly Hills)$/.test(e.city ?? '')))
add(['san fran', 'sf', 'frisco'], nameTerm('san francisco'))
add(['philly'], anyOf('philly', ['philadelphia', 'philly']))
add(['vegas'], nameTerm('las vegas'))
add(['nola'], nameTerm('new orleans'))
add(['oahu', 'waikiki beach'], only('oahu', (e) => e.region === 'Hawaii'))
const VINEYARD = ['Oak Bluffs', 'Edgartown', 'Chilmark', 'West Tisbury', 'Vineyard Haven']
add(['marthas vineyard', 'the vineyard', 'vineyard'], anyOf('marthas vineyard', ['marthas vineyard'], (e) => (VINEYARD.includes(e.city ?? '') ? 3 : -1)))

for (const f of FOODS) add(f.ask, foodTerm(f))
for (const d of DAYS_OUT) add(d.ask, anyOf(d.said.toLowerCase(), d.words, (e) => (d.on.includes(e.date.slice(5)) ? 3 : -1)))
for (const m of MEALS)
  add([m, m === 'lunch' ? 'lunches' : `${m}s`], {
    said: m,
    score: (e) => (e.kind !== 'meal' ? -1 : whole(plainPlace(e), m) ? 3 : e.meal === m ? 2 : whole(hay(e).food, m) ? 1 : -1),
  })
const plainPlace = (e: MealEntry) => ` ${plain(e.venue)} `
add(['state dinner', 'state dinners', 'state banquet'], anyOf('state dinner', ['state dinner', 'state banquet'], (e) => (e.kind === 'meal' && e.venueType === 'state dinner' ? 3 : -1)))
add(['hamburger', 'hamburgers', 'burger', 'burgers'], wordTerm('burger'))
add(['first lady', 'his wife', 'wife'], anyOf('michelle obama', ['michelle obama', 'michelle']))
add(['michelle'], anyOf('michelle', ['michelle']))
add(['daughters', 'his daughters', 'the girls'], anyOf('malia and sasha', ['malia', 'sasha']))
add(['vice president', 'vp', 'veep'], anyOf('joe biden', ['joe biden', 'vice president']))
add(['anthony bourdain'], anyOf('bourdain', ['bourdain']))
add(['5 guys'], nameTerm('five guys'))
add(['new britain'], nameTerm('new britain'))

const LONGEST = Math.max(...[...MEANS.keys()].map((k) => k.split(' ').length))

/** Words that carry nothing, dropped when something else is left to look for. */
const FILLER = new Set(
  'a an and any at ate by did do does eat eaten eating eats every for from had has have he her his in is it meal meals near of on or place places the their to visit visited was went what when where which who with obama obamas president food foods restaurant restaurants'.split(' '),
)

/* ---------- dates ---------- */

const MONTH = new Map<string, number>()
for (let i = 1; i <= 12; i++) {
  const name = monthName(i).toLowerCase()
  MONTH.set(name, i)
  MONTH.set(name.slice(0, 3), i)
}
MONTH.set('sept', 9)
/** Also ordinary words, so on their own they need a number beside them. */
const SHY = new Set(['may', 'mar'])

type When = { y?: number; m?: number; d?: number }
const two = (n: number) => String(n).padStart(2, '0')

function dateTerm({ y, m, d }: When, said: string): Term {
  const day = m && d ? `${two(m)}-${two(d)}` : ''
  return only(said, (e) => {
    if (y && !e.date.startsWith(String(y))) return false
    if (day) return e.date.slice(5) === day
    return !m || Number(e.date.slice(5, 7)) === m
  })
}

const dayNo = (t?: string) => {
  const hit = t?.match(/^(\d{1,2})(st|nd|rd|th)?$/)
  const n = hit ? Number(hit[1]) : 0
  return n >= 1 && n <= 31 ? n : undefined
}
const yearNo = (t?: string) => (t && /^20(09|1[0-7])$/.test(t) ? Number(t) : undefined)

/** "4 July", "July 4th 2012", "Dec 2013", "2012". Says how many words it used. */
function readDate(ts: string[], i: number): { when: When; used: number } | null {
  const day = dayNo(ts[i])
  if (day) {
    const j = ts[i + 1] === 'of' ? i + 2 : i + 1
    const m = MONTH.get(ts[j])
    if (!m) return null
    const y = yearNo(ts[j + 1])
    return { when: { d: day, m, y }, used: j - i + (y ? 2 : 1) }
  }
  const m = MONTH.get(ts[i])
  if (m) {
    const d = yearNo(ts[i + 1]) ? undefined : dayNo(ts[i + 1])
    const y = yearNo(ts[i + (d ? 2 : 1)])
    if (SHY.has(ts[i]) && !d && !y && !(ts[i] === 'may' && (ts.length === 1 || ts[i - 1] === 'in'))) return null
    return { when: { m, d, y }, used: 1 + (d ? 1 : 0) + (y ? 1 : 0) }
  }
  const y = yearNo(ts[i])
  return y ? { when: { y }, used: 1 } : null
}

/* ---------- reading a search ---------- */

type Query = { terms: Term[]; phrase: string }

function read(raw: string): Query {
  const terms: Term[] = []
  let s = raw.toLowerCase()
  // Dates in figures: 2014-04-23, and 23/4/2014 the British way round.
  s = s.replace(/\b(20\d\d)-(\d\d?)(?:-(\d\d?))?\b/g, (said, y, m, d) => (terms.push(dateTerm({ y: +y, m: +m, d: d ? +d : undefined }, said)), ' '))
  s = s.replace(/\b(\d\d?)[/.](\d\d?)[/.](20\d\d)\b/g, (said, a, b, y) => {
    const [d, m] = +b > 12 ? [+b, +a] : [+a, +b]
    terms.push(dateTerm({ y: +y, m, d }, said))
    return ' '
  })
  const phrase = plain(s)
  const ts = phrase.split(' ').filter(Boolean)
  const loose: string[] = []
  for (let i = 0; i < ts.length; ) {
    let used = 0
    for (let n = Math.min(LONGEST, ts.length - i); n > 0; n--) {
      const said = ts.slice(i, i + n).join(' ')
      const means = MEANS.get(said)
      if (!means || (n === 1 && ts.length > 1 && ALSO_WORDS.has(said))) continue
      terms.push(means)
      used = n
      break
    }
    if (!used) {
      const date = readDate(ts, i)
      if (date) {
        terms.push(dateTerm(date.when, ts.slice(i, i + date.used).join(' ')))
        used = date.used
      }
    }
    if (!used) {
      loose.push(ts[i])
      used = 1
    }
    i += used
  }
  const kept = loose.filter((w) => !FILLER.has(w))
  for (const w of kept.length || terms.length ? kept : loose) terms.push(wordTerm(w))
  return { terms, phrase }
}

export type Search = {
  /** -1 when the entry does not answer the search; higher answers it better. */
  score: (e: Entry) => number
  /** The words really used, when the ones typed found nothing. */
  corrected?: string
  /** The same search with a likelier spelling, when the one typed found little. */
  better?: string
  /** Each part of the search on its own, when no meal answers all of them. */
  parts: string[]
}

function scorer({ terms, phrase }: Query) {
  const seen = new Map<Entry, number>()
  const words = phrase.includes(' ') ? phrase : ''
  return (e: Entry) => {
    const had = seen.get(e)
    if (had != null) return had
    let sum = 0
    for (const t of terms) {
      const s = t.score(e)
      if (s < 0) {
        sum = -1
        break
      }
      sum += s
    }
    // A name typed as it is written always finds its place, whatever its words mean.
    if (words && e.kind === 'meal' && ` ${plain(e.venue)} ${plain(e.city)} `.includes(` ${words}`)) sum = Math.max(sum, terms.length * 3 + 1)
    seen.set(e, sum)
    return sum
  }
}

/** How many single-letter slips apart two words are. Two swapped letters are one slip. */
function slips(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let old: number[] = []
  let last = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, old[j - 2] + 1)
      row.push(v)
    }
    old = last
    last = row
  }
  return last[b.length]
}

/** Words worth correcting to: everything on the site, and every single word with a meaning. */
let targets: [string, number][] | undefined
function nearest(w: string): string | null {
  if (w.length < 4 || /\d/.test(w) || NOT_VISITED.has(w)) return null
  targets ??= [...new Map([...[...MEANS.keys()].filter((k) => k.length > 3 && !k.includes(' ')).map((k) => [k, 3] as const), ...VOCAB])]
  const max = w.length >= 8 ? 2 : 1
  let pick: string | null = null
  let score = Infinity
  for (const [t, n] of targets) {
    if (t.length < 4 || t === w) continue
    const d = slips(w, t, max)
    if (d > max) continue
    // Fewest slips, then the same first letter, then the commoner word.
    const s = d * 100 + (t[0] === w[0] ? 0 : 60) - Math.min(40, Math.log2(n + 1) * 5)
    if (s < score) {
      score = s
      pick = t
    }
  }
  return pick
}

const count = (score: (e: Entry) => number) => MEALS_ONLY.reduce((n, m) => n + (score(m) >= 0 ? 1 : 0), 0)

const cache = new Map<string, Search>()

export function search(raw: string): Search {
  const key = raw.trim()
  const had = cache.get(key)
  if (had) return had
  const q = read(key)
  let out: Search = { score: q.terms.length ? scorer(q) : () => 0, parts: [] }
  if (q.terms.length) {
    const n = count(out.score)
    // Only a word that finds little on its own can be the misspelt one.
    const swap = (few: number) => {
      let changed = false
      const text = q.phrase.split(' ').map((w) => {
        const t = q.terms.find((x) => x.loose && x.said === w)
        if (!t || count(t.score) > few) return w
        const near = nearest(w)
        if (!near || (few && (VOCAB.get(near) ?? 0) < 10)) return w
        changed = true
        return near
      })
      return changed ? text.join(' ') : null
    }
    if (n === 0) {
      const fixed = swap(0)
      if (fixed) {
        const score = scorer(read(fixed))
        if (count(score)) out = { score, corrected: fixed, parts: [] }
      }
      if (!out.corrected && q.terms.length > 1) out.parts = uniq(q.terms.filter((t) => count(t.score)).map((t) => t.said))
    } else if (n <= 2) {
      const fixed = swap(2)
      if (fixed) out.better = fixed
    }
  }
  if (cache.size > 200) cache.clear()
  cache.set(key, out)
  return out
}

export const matches = (e: Entry, q: string) => search(q).score(e) >= 0

/** How well a meal answers a search, for putting the best answers first. */
export const searchTier = (e: Entry, q: string) => (q.trim() && e.kind === 'meal' ? search(q).score(e) : 0)

/* ---------- famous places that are not here ---------- */

const MISSES = [
  {
    ask: /\bbens?( s)?( chil+i)?( bowl)\b|\bbens chil+i\b/,
    text: 'He ate at Ben’s Chili Bowl on 10 January 2009, ten days before he took office. This site starts on the day he did.',
    instead: 'Hot dogs',
  },
]
export const knownMiss = (raw: string) => MISSES.find((m) => m.ask.test(plain(raw)))

/** Searches that always have something good behind them. */
export const TRY = ['Asia', 'Burgers', 'Hawaii', 'Joe Biden', 'July 2012', 'Barbecue']

/* ---------- suggestions ---------- */

export type Suggestion = { label: string; kind: string; q: string; where?: string; words: string; weight: number }

let all: Suggestion[] | undefined
function suggestions(): Suggestion[] {
  if (all) return all
  const out: Suggestion[] = []
  const put = (kind: string, weight: number, label: string, also: string[] = [], where?: string, q = label) =>
    out.push({ label, kind, q, where, weight, words: ` ${[label, ...also].map(plain).join(' | ')} ` })
  for (const r of REGIONS) put('Region', 50, r.name, r.also)
  for (const c of COUNTRIES) put('Country', 45, c, { 'United Kingdom': ['uk', 'britain', 'england'], 'United States': ['usa', 'america'], Netherlands: ['holland'], Myanmar: ['burma'], Turkey: ['turkiye'], 'Czech Republic': ['czechia'] }[c])
  for (const s of US_STATES) put('State', 44, s, Object.keys(STATES).filter((k) => STATES[k] === s))
  for (const c of CITIES) put('City', 40, c, c === 'New York' ? ['nyc'] : c === 'Los Angeles' ? ['la'] : [])
  for (const f of FOODS) put('Food', 42, f.said, f.ask)
  for (const w of ['Burgers', 'Fries', 'Pie', 'Coffee', 'Wine', 'Lobster', 'Fried chicken', 'Iced tea', 'Shrimp', 'Salad', 'Turkey sandwich']) put('Food', 42, w)
  for (const m of MEALS) put('Meal', 41, m[0].toUpperCase() + m.slice(1))
  for (const d of DAYS_OUT) put('Occasion', 41, d.said, d.ask)
  for (const w of ['State dinner', 'Birthday', 'Date night', 'Fundraiser', 'Seder']) put('Occasion', 41, w)
  const seen = new Map<string, number>()
  for (const m of MEALS_ONLY) for (const p of m.with) seen.set(p, (seen.get(p) ?? 0) + 1)
  for (const p of PEOPLE) put('Person', 30 + Math.min(12, seen.get(p) ?? 0), p)
  const venues = new Map<string, MealEntry>()
  for (const m of MEALS_ONLY) {
    const v = plainVenue(m)
    const had = venues.get(v)
    if (!had || storyScore(m) > storyScore(had)) venues.set(v, m)
  }
  for (const [v, m] of venues) put('Place', 25 + Math.min(12, storyScore(m) / 50), v, [], m.city && !plain(v).includes(plain(m.city)) ? m.city : undefined)
  for (let i = 1; i <= 12; i++) put('Date', 38, monthName(i))
  for (let y = 2009; y <= 2017; y++) {
    put('Date', 38, String(y))
    for (let i = 1; i <= 12; i++) put('Date', 20, `${monthName(i)} ${y}`)
  }
  return (all = out)
}

/** What the reader may be typing. The caller counts the meals behind each and drops the ones with none. */
export function suggest(raw: string, countFor: (q: string) => number, max = 7): (Suggestion & { n: number })[] {
  const q = plain(raw)
  if (!q) return TRY.map((label) => suggestions().find((s) => s.label === label)!).map((s) => ({ ...s, n: countFor(s.q) })).filter((s) => s.n)
  const ts = q.split(' ')
  const found = suggestions()
    .filter((s) => ts.every((t) => s.words.includes(` ${t}`)))
    .map((s) => {
      const name = plain(s.label).replace(/^the /, '')
      return { s, at: s.weight + (name === q ? 200 : name.startsWith(q) ? 100 : 0) - s.label.length / 10 }
    })
    .sort((a, b) => b.at - a.at)
  const out: (Suggestion & { n: number })[] = []
  const used = new Set<string>([q])
  for (const { s } of found) {
    const key = plain(s.q)
    if (used.has(key)) continue
    used.add(key)
    const n = countFor(s.q)
    if (n) out.push({ ...s, n })
    if (out.length === max) break
  }
  return out
}
