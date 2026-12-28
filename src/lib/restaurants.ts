import { access, MEALS_ONLY, type MealEntry } from './data'
import { placeKey } from './been'

export type Restaurant = { path: string; title: string; meals: MealEntry[] }
export const restaurants = new Map<string, Restaurant>()
const byPlace = new Map<string, Restaurant>()
for (const m of MEALS_ONLY) {
  if (access(m) === 'private') continue
  const key = placeKey(m)
  if (!byPlace.has(key)) {
    const slug = (m.venue + '-' + m.city).normalize('NFD').toLowerCase().replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
    let path = '/restaurant/' + slug + '/'
    if (restaurants.has(path)) path = '/restaurant/' + m.id + '/'
    const page = { path, title: m.venue + ', ' + m.city, meals: [] }
    restaurants.set(path, page)
    byPlace.set(key, page)
  }
  byPlace.get(key)!.meals.push(m)
}
export const restaurantFor = (m: MealEntry) => byPlace.get(placeKey(m))
