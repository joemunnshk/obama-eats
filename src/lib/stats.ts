import STATS from '../data/stats.json'
import { access, MEAL_BY_ID, MEALS_ONLY, plainVenue, type MealEntry } from './data'

/**
 * The meals behind each number, checked one by one. Word matching is not
 * enough: "burger" also finds the one he bought for an aide and the platters
 * on a shared table, and neither is his. A number is the length of its list.
 */
const LISTS = STATS as Record<string, string[]>

export type Fact = {
  key: string
  n: number
  /** Follows the number: "21" + "burgers on record". */
  head: string
  body: string
  /** The line sent with the link. */
  share: string
  source?: { title: string; url: string }
  meals: MealEntry[]
  /** The meal whose photo goes with the number. */
  photo?: MealEntry
}

function get(id: string): MealEntry {
  const m = MEAL_BY_ID.get(id)
  if (!m) throw new Error(`stats.json names a meal that does not exist: ${id}`)
  return m
}
const list = (key: string) => LISTS[key].map(get)
const count = (key: string) => LISTS[key].length

const fact = (key: string, photo: string | undefined, rest: Omit<Fact, 'key' | 'n' | 'meals' | 'photo'> & { n?: number }): Fact => ({
  key,
  n: count(key),
  meals: list(key),
  photo: photo ? get(photo) : undefined,
  ...rest,
})

export const FACTS: Fact[] = [
  fact('burgers', '2009-05-29-five-guys', {
    head: 'burgers',
    body: 'Two of them at Ray\u2019s Hell Burger: one with Joe Biden, one with the president of Russia. Burgers he bought for staff, or that were shared around a table, are not counted.',
    share: `Obama had ${count('burgers')} burgers on record as president.`,
  }),
  fact('mustard', undefined, {
    head: 'burgers with mustard, none with ketchup',
    body: 'Most reports do not say what went on the burger. When they do mention mustard or ketchup, it is mustard every time. Two of them spell it out: no ketchup.',
    share: `Obama\u2019s burgers on record: ${count('mustard')} with mustard, 0 with ketchup.`,
  }),
  fact('broccoli', undefined, {
    head: 'orders of broccoli',
    body: `In July 2013 he told a child at the Kids\u2019 State Dinner that broccoli was his favourite food. In ${MEALS_ONLY.length} recorded meals there is no sign of him ordering it anywhere. But he may have meant it. Nancy-Ann DeParle, who travelled with him, says he was brought the same plain meal before almost every event on the road: salmon or chicken, brown rice and broccoli.`,
    share: 'Obama said his favourite food was broccoli. Times he ordered it on record as president: 0.',
    source: {
      title: 'ABC News on the broccoli answer',
      url: 'https://abcnews.go.com/blogs/health/2013/07/10/obamas-favorite-food-quip-rekindles-broccoli-debate',
    },
  }),
  fact('shave-ice', '2010-12-27-island-snow-hawaii', {
    head: 'trips to one shave ice shop',
    body: 'Island Snow in Kailua, Hawaii. He went at least once on every Christmas holiday of his presidency, eight in a row.',
    share: `Obama went to the same shave ice shop in Hawaii ${count('shave-ice')} times as president.`,
  }),
  fact('beer', '2015-06-07-village-square-krun', {
    head: 'stops for a beer',
    body: 'Bud Light four times and Guinness three. One was a wheat beer at breakfast in Bavaria with Angela Merkel. Beers listed only on an official menu are not counted.',
    share: `Obama had a beer ${count('beer')} times on record as president. One was at breakfast.`,
  }),
  fact('ice-cream', '2012-06-25-unh-dairy-bar', {
    head: 'ice cream stops',
    body: 'Mint chocolate chip came up three times, more than any other flavour. Desserts at official dinners are not counted.',
    share: `Obama stopped for ice cream ${count('ice-cream')} times on record as president. Mint chocolate chip won.`,
  }),
  fact('barbecue', '2014-07-10-franklin-barbecue', {
    head: 'barbecue meals',
    body: 'At Franklin Barbecue in Austin he skipped the famous line, bought lunch for the couple he cut in front of, and spent over $300. One set of Memphis ribs was eaten on Air Force One.',
    share: `Obama had barbecue ${count('barbecue')} times on record as president, once on Air Force One.`,
  }),
  fact('pies', undefined, {
    n: 9,
    head: 'pies at one Thanksgiving',
    body: 'The White House menu for 2013 had nine. Six was usual.',
    share: 'The Obamas had nine pies at Thanksgiving in 2013.',
  }),
]

export const FACT_BY_KEY = new Map(FACTS.map((f) => [f.key, f]))

const ranked = (m: Map<string, MealEntry[]>) => [...m].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))

function groupBy(meals: MealEntry[], key: (m: MealEntry) => string) {
  const out = new Map<string, MealEntry[]>()
  for (const m of meals) out.set(key(m), [...(out.get(key(m)) ?? []), m])
  return out
}

/** Places open to anybody that he kept going back to: four visits or more. */
export const REGULARS = ranked(groupBy(MEALS_ONLY.filter((m) => access(m) !== 'private'), (m) => `${plainVenue(m)}|${m.city}`))
  .filter(([, v]) => v.length >= 4)
  .map(([, v]) => ({ name: plainVenue(v[0]), sub: v[0].city, meals: v }))

const mealsWith = (name: string) => MEALS_ONLY.filter((m) => m.with.includes(name))

export const WITH_MICHELLE = mealsWith('Michelle Obama').length

/** Named people outside the household. Groups such as "G20 leaders" are not people. */
export const COMPANY = [
  ['Joe Biden', 'Vice president'],
  ['Angela Merkel', 'Chancellor of Germany'],
  ['Valerie Jarrett', 'White House adviser'],
  ['David Cameron', 'UK prime minister'],
  ['Hillary Clinton', 'Secretary of state'],
  ['Benjamin Netanyahu', 'Prime minister of Israel'],
  ['Nancy Pelosi', 'House Democratic leader'],
  ['Xi Jinping', 'President of China'],
]
  .map(([name, sub]) => ({ name, sub, meals: mealsWith(name) }))
  .sort((a, b) => b.meals.length - a.meals.length)

const us = MEALS_ONLY.filter((m) => m.country === 'United States')
const regions = groupBy(us, (m) => m.region)
const NOT_STATES = ['District of Columbia', 'Puerto Rico']
export const STATE_COUNT = [...regions.keys()].filter((r) => r && !NOT_STATES.includes(r)).length
export const COUNTRY_COUNT = new Set(MEALS_ONLY.map((m) => m.country)).size
export const TOP_STATES = ranked(regions)
  .slice(0, 10)
  .map(([name, v]) => ({ name, n: v.length }))
