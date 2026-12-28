import { publish } from './cloud'
import { Preferences } from '@capacitor/preferences'

/**
 * iOS may clear a web view's localStorage when the phone is short of space.
 * Anything the reader chose to keep is also written to the app's own
 * preferences, which iOS does not clear, and copied back on launch.
 */
export const KEPT = ['oe:been', 'oe:saved', 'oe:daily', 'oe:notes', 'oe:recent', 'oe:plans', 'oe:theme'] as const

export const keep = (key: string, value: string) => {
  void publish(key,value).catch(()=>window.dispatchEvent(new Event('oe:sync-error')))
  void Preferences.set({ key, value }).catch(() => {})
}

export async function restore() {
  for (const key of KEPT) {
    const { value } = await Preferences.get({ key })
    if (value != null) window.localStorage.setItem(key, value)
    else {
      const here = window.localStorage.getItem(key)
      if (here != null) keep(key, here)
    }
  }
}
