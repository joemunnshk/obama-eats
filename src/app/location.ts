import { Geolocation } from '@capacitor/geolocation'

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
