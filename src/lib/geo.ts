import PLACES from '../data/places.json'
import type { MealEntry } from './data'
export type Point = { lat: number; lng: number }
export type Spot = Point & { precise: boolean }
export const spotFor = (m: MealEntry) => (PLACES as Record<string,Spot>)[[m.venue,m.city,m.region,m.country].join('|')]
const rad = (d: number) => d * Math.PI / 180
export function distance(a: Point, b: Point) {
  const h = Math.sin(rad(b.lat-a.lat)/2)**2 + Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lng-a.lng)/2)**2
  return 12742 * Math.asin(Math.sqrt(Math.min(1,h)))
}
