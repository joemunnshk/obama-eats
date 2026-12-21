import { LocalNotifications } from '@capacitor/local-notifications'
import { useSyncExternalStore } from 'react'
import { birthdayMeal, dayKey, dayName } from '../lib/birthday'
import { hasDish, longDate, onDay, placeLine, wentTo } from '../lib/data'
import { birthdayPath } from '../lib/route'
import { keep } from './store'

/**
 * One notification a day, written and scheduled on the phone. iOS holds at
 * most 64 waiting notifications for an app, so sixty days are set at a time and
 * topped up whenever the app is opened.
 */
export const DAYS_AHEAD = 60
const KEY = 'oe:daily'

export type Daily = { on: boolean; time: string }
const OFF: Daily = { on: false, time: '09:00' }

let now: Daily | null = null
const listeners = new Set<() => void>()

function read(): Daily {
  if (now) return now
  try {
    const x = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Daily | null
    now = x && typeof x.on === 'boolean' && /^\d\d:\d\d$/.test(x.time) ? { on: x.on, time: x.time } : OFF
  } catch {
    now = OFF
  }
  return now
}

function write(next: Daily) {
  now = next
  const text = JSON.stringify(next)
  try {
    window.localStorage.setItem(KEY, text)
  } catch {
    // The copy below still holds it.
  }
  keep(KEY, text)
  listeners.forEach((l) => l())
}

export const useDaily = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    read,
    () => OFF,
  )

const clip = (s: string, n: number) => {
  if (s.length <= n) return s
  const cut = s.slice(0, n)
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.]$/, '')}…`
}

/** The words for one day. The meal is the one the On this day page leads with. */
export function message(key: string) {
  const { meal, exact, others } = birthdayMeal(key)
  const food = hasDish(meal) ? ` ${clip(meal.ordered, 110)}` : ''
  const did = `Obama ${wentTo(meal)} in ${placeLine(meal)}.${food}`
  if (exact && meal.dateConfidence === 'exact') return { title: `On this day in ${meal.date.slice(0, 4)}`, body: did }
  return {
    title: exact ? `Around this day in ${meal.date.slice(0, 4)}` : others.length ? `${dayName(key)}: the food went unreported` : `No meal on record for ${dayName(key)}`,
    body: exact ? did : `The closest: ${onDay(meal, longDate(meal.date)).replace(/^O/, 'o').replace(/^A/, 'a')}, ${did}`,
  }
}

export function plan(time: string, from = new Date()) {
  const [h, m] = time.split(':').map(Number)
  const out = []
  for (let i = 0; out.length < DAYS_AHEAD; i++) {
    const at = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, h, m, 0, 0)
    if (at <= from) continue
    const key = dayKey(at.getMonth() + 1, at.getDate())
    out.push({ id: out.length + 1, ...message(key), schedule: { at }, extra: { path: birthdayPath(key) } })
  }
  return out
}

// One at a time, so a quick change of time never leaves two sets waiting.
let queue: Promise<unknown> = Promise.resolve()
const inTurn = <T,>(job: () => Promise<T>) => {
  const next = queue.then(job, job)
  queue = next.catch(() => {})
  return next
}

async function clear() {
  const { notifications } = await LocalNotifications.getPending()
  if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) })
}

const set = (time: string) =>
  inTurn(async () => {
    await clear()
    await LocalNotifications.schedule({ notifications: plan(time) })
  })

/** Turns it on or moves it. iOS asks the reader the first time. */
export async function turnOn(time: string): Promise<'on' | 'refused' | 'failed'> {
  try {
    let p = await LocalNotifications.checkPermissions()
    if (p.display !== 'granted' && p.display !== 'denied') p = await LocalNotifications.requestPermissions()
    if (p.display !== 'granted') {
      write({ on: false, time })
      return 'refused'
    }
    await set(time)
    write({ on: true, time })
    return 'on'
  } catch {
    write({ on: false, time })
    return 'failed'
  }
}

export async function turnOff() {
  write({ ...read(), on: false })
  await inTurn(clear).catch(() => {})
}

/** On opening the app: fill the next sixty days again, or notice it was switched off in Settings. */
export async function topUp() {
  const { on, time } = read()
  if (!on) return
  try {
    const p = await LocalNotifications.checkPermissions()
    if (p.display === 'granted') await set(time)
    else if (p.display === 'denied') write({ on: false, time })
  } catch {
    // Those already waiting still stand.
  }
}
