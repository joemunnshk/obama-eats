import { useSyncExternalStore } from 'react'
import type { Meal } from './data'

/** In the app, a second copy that iOS will not clear. */
const keep = __APP__ ? (value: string) => void import('../app/store').then((s) => s.keep(KEY, value)) : undefined

/** Places the reader has ticked off. Kept in this browser and sent nowhere. */
const KEY = 'oe:been'
const NONE: ReadonlySet<string> = new Set()
const listeners = new Set<() => void>()
let now: ReadonlySet<string> | null = null

export const placeKey = (m: Pick<Meal, 'venue' | 'city'>) => `${m.venue}|${m.city}`

function read(): ReadonlySet<string> {
  if (now) return now
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '[]')
    now = new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    now = NONE
  }
  return now
}

export function toggleBeen(key: string) {
  const next = new Set(read())
  if (!next.delete(key)) next.add(key)
  writeBeen(next)
}

export function addBeen(keys: string[]) {
  writeBeen(new Set([...read(), ...keys]))
}

function writeBeen(next: Set<string>) {
  now = next
  try {
    window.localStorage.setItem(KEY, JSON.stringify([...next]))
  } catch {
    // Private windows may refuse. The tick still holds until the page closes.
  }
  keep?.(JSON.stringify([...next]))
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  const other = (ev: StorageEvent) => {
    if (ev.key !== KEY) return
    now = null
    l()
  }
  listeners.add(l)
  window.addEventListener('storage', other)
  return () => {
    listeners.delete(l)
    window.removeEventListener('storage', other)
  }
}

export const useBeen = () => useSyncExternalStore(subscribe, read, () => NONE)
