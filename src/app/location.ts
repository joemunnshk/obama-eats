import { Geolocation } from '@capacitor/geolocation'
import { Preferences } from '@capacitor/preferences'

export type Answer = { lat: number; lng: number } | 'refused' | 'failed'

/** True when the reader has already said yes, so asking again would show nothing. */
export async function alreadyAllowed() {
  try {
    const p = await Geolocation.checkPermissions()
    return p.location === 'granted' || p.coarseLocation === 'granted'
  } catch {
    return false
  }
}

/**
 * Asks for location once, the first time the app opens, so Near me is ready
 * when it is wanted. Reads no position. After a no, Near me takes a typed place.
 */
export async function askOnce() {
  const key = 'oe:asked-location'
  try {
    if ((await Preferences.get({ key })).value) return
    await Preferences.set({ key, value: '1' })
    if ((await Geolocation.checkPermissions()).location === 'prompt') await Geolocation.requestPermissions({ permissions: ['location'] })
  } catch {
    // Location Services are off for the whole phone. Near me says what to do.
  }
}

const refused = async () => {
  try {
    return (await Geolocation.checkPermissions()).location === 'denied'
  } catch {
    return false
  }
}

/** One reading, never a track. iOS asks the reader the first time. */
export async function whereAmI(): Promise<Answer> {
  try {
    const p = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 })
    return { lat: p.coords.latitude, lng: p.coords.longitude }
  } catch {
    return (await refused()) ? 'refused' : 'failed'
  }
}
