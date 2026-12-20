import { useSyncExternalStore } from 'react'
import { keep } from './store'

/** Meals the reader saved, newest first. On this phone only. */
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
  now = old.includes(id) ? old.filter((x) => x !== id) : [id, ...old]
  const text = JSON.stringify(now)
  try {
    window.localStorage.setItem(KEY, text)
  } catch {
    // The copy below still holds it.
  }
  keep(KEY, text)
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

export const useSaved = () => useSyncExternalStore(subscribe, read, () => NONE)
