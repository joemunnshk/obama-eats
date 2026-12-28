import { canEatAt, MEALS_ONLY, REPORTED, storyScore, type MealEntry } from './data'
import { CONTINENTS } from './search'
import { placeKey } from './been'
import { FACT_BY_KEY, REGULARS } from './stats'

export type Guide = { path: string; title: string; intro: string; meals: MealEntry[]; city?: string; trip?: boolean; region?: boolean; world?: boolean }
const slug = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const cities = new Map<string, Map<string, MealEntry>>()
for (const m of MEALS_ONLY.filter(canEatAt)) {
  if (!m.city) continue
  const key = [m.city, m.region, m.country].join('|')
  const stops = cities.get(key) ?? new Map<string, MealEntry>()
  const old = stops.get(placeKey(m))
  const score = (x: MealEntry) => Number(!!x.ordered) * 100 + storyScore(x)
  if (!old || score(m) > score(old)) stops.set(placeKey(m), m)
  cities.set(key, stops)
}

export const GUIDES: Guide[] = []
for (const stops of cities.values()) {
  if (stops.size < 3) continue
  const meals = [...stops.values()].sort((a,b) => Number(!!b.ordered) - Number(!!a.ordered) || storyScore(b) - storyScore(a))
  const city = meals[0].region === 'District of Columbia' ? 'Washington, DC' : meals[0].city
  if (city === 'Paris') continue // The old URL now opens Europe.
  GUIDES.push({ path: '/city/' + slug(city) + '/', title: 'Obama’s ' + city, city, meals,
    intro: `Explore ${meals.length} places where Obama ate in ${city}. Check hours before you go.` })
}
GUIDES.sort((a,b) => b.meals.length - a.meals.length)
const collection = (key: string, title: string, intro: string, meals: MealEntry[]) =>
  GUIDES.push({ path: '/collection/' + key + '/', title, intro, meals })
collection('regulars', 'His regular spots', 'Four visits or more, with one meal to introduce each place.', REGULARS.map(r => r.meals[0]))
collection('burgers', 'Every burger on record', 'From lunch with Biden to a burger with the Russian president.', FACT_BY_KEY.get('burgers')!.meals)
collection('michelle', 'Meals with Michelle', 'Family meals, date nights and official dinners together.', REPORTED.filter(m => m.with.includes('Michelle Obama')))
collection('world-leaders', 'At the table with world leaders', 'Meals with Merkel, Cameron, Netanyahu and Xi.', REPORTED.filter(m => m.with.some(p => ['Angela Merkel','David Cameron','Benjamin Netanyahu','Xi Jinping'].includes(p))))
collection('unusual', 'Off the usual menu', 'From moose to sea urchin, a selection of memorable menus.', REPORTED.filter(m => /\b(moose|bison|sea urchin|reindeer|whale)\b/i.test(m.ordered)))
collection('returns', 'Back for another meal', 'The return visits to his regular spots, in date order.', REGULARS.flatMap(r => r.meals.slice(1)).sort((a,b) => a.date.localeCompare(b.date)))

const trips = new Map<string, MealEntry[]>()
for (const m of REPORTED) {
  if (!m.country || m.country === 'United States') continue
  const key = slug(m.country) + '-' + m.date.slice(0,7)
  const list = trips.get(key) ?? []
  list.push(m)
  trips.set(key, list)
}
for (const [key, meals] of trips) {
  const month = new Date(meals[0].date).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  GUIDES.push({ path: '/collection/' + key + '/', title: meals[0].country + ' · ' + month, intro: 'On the road with the president, one reported meal at a time.', meals, trip: true })
}
const regions = new Map<string,MealEntry[]>()
for (const stops of cities.values()) for (const m of stops.values()) {
  const region = m.country === 'United States' ? m.region || m.country : m.country
  const list = regions.get(region) ?? []
  list.push(m)
  regions.set(region,list)
}
for (const [region,meals] of [...regions].sort(([a],[b])=>a.localeCompare(b))) {
  if (region === 'Canada') continue // The country guide uses this path.
  if (new Set(meals.map(m=>m.city)).size===1 && meals.length>=3) continue
  GUIDES.push({path:'/region/'+slug(region)+'/',title:region,meals,region:true,intro:'Places marked open, with one visit for each stop.'})
}

// A city tour counts distinct open venues. World guides also cover private
// dinners and closed venues, so count reported meals and keep repeat visits.
for (const { name, countries } of [...CONTINENTS, { name: 'Canada', countries: ['Canada'] }]) {
  const meals = REPORTED.filter(m => countries.includes(m.country)).sort((a,b) => storyScore(b) - storyScore(a))
  if (meals.length < 4) continue
  GUIDES.push({
    path: '/region/' + slug(name) + '/', title: name, meals, world: true,
    intro: `${meals.length.toLocaleString('en-GB')} reported meals in ${name}, from the archive of Obama’s presidency.`,
  })
}

// Keep short trips and old links available without crowding the directory.
export const DIRECTORY = GUIDES.filter(g => g.meals.length > 3 && (!g.region || g.meals[0].country === 'United States'))
export const guideByPath = new Map(GUIDES.map(g => [g.path, g]))
const europe = guideByPath.get('/region/europe/')
if (europe) guideByPath.set('/city/paris/', europe)
