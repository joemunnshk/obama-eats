import { placeLine, type MealEntry } from './data'
import type { Answer } from '../app/location'

export async function locate(): Promise<Answer> {
  if (__APP__) return (await import('../app/location')).whereAmI()
  if (!navigator.geolocation) return 'failed'
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      (err) => resolve(err.code === 1 ? 'refused' : 'failed'),
      { timeout: 15000, maximumAge: 600000 },
    )
  })
}

export function mapsUrl(meal: MealEntry, directions = false, mode?: 'walking' | 'driving') {
  const destination = encodeURIComponent(`${meal.venue.replace(/\s*\([^)]*\)/g, '')}, ${placeLine(meal)}`)
  if (__APP__) return `https://maps.apple.com/?${directions ? 'daddr' : 'q'}=${destination}${mode ? '&dirflg=' + mode[0] : ''}`
  return 'https://www.google.com/maps/' + (directions ? 'dir/?api=1&destination=' : 'search/?api=1&query=') + destination + (mode ? '&travelmode=' + mode : '')
}
