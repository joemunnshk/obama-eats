import type { MealEntry } from './data'
import { restaurantFor } from './restaurants'

export function post(action: 'event' | 'book', data: Record<string, string>) {
  return fetch('/api/' + action, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    credentials: 'omit', referrerPolicy: 'strict-origin', keepalive: true,
    body: JSON.stringify(data),
  })
}

export function countSearch() {
  if (!__APP__) void post('event', { event: 'birthday_search' }).catch(() => {})
}

export function restaurantClick(meal: MealEntry, event: 'website' | 'directions' | 'map') {
  if (__APP__) return
  const restaurant = restaurantFor(meal)?.path
  if (restaurant) void post('event', { event, restaurant }).catch(() => {})
}
