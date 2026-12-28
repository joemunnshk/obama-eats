import { useSyncExternalStore } from 'react'

/** Meals the reader saved, newest first. On this device only. */
const KEY = 'oe:saved'
const NONE: readonly string[] = []
const listeners = new Set<() => void>()
let now: readonly string[] | null = null

function read(): readonly string[] {
  if (now) return now
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '[]')
    now = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : NONE
  } catch {
    now = NONE
  }
  return now
}

export function toggleSaved(id: string) {
  const old = read()
  if (old.includes(id)) {
    writeSaved(old.filter(x => x !== id))
    window.dispatchEvent(new CustomEvent('oe:removed', { detail: id }))
  } else writeSaved([id, ...old])
}

export function addSaved(ids: string[]) {
  writeSaved([...new Set([...read(), ...ids])])
}

function writeSaved(ids: string[]) {
  now = ids
  const text = JSON.stringify(now)
  try {
    window.localStorage.setItem(KEY, text)
  } catch {
    // The copy below still holds it.
  }
  if (__APP__) void import('./store').then((s) => s.keep(KEY, text))
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  const other = (ev: StorageEvent) => {
    if (ev.key !== KEY && ev.key !== null) return
    now = null
    l()
  }
  window.addEventListener('storage', other)
  return () => {
    listeners.delete(l)
    window.removeEventListener('storage', other)
  }
}

export const useSaved = () => useSyncExternalStore(subscribe, read, () => NONE)
