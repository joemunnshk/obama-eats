import GAME from '../data/game.json'
import { MEAL_BY_ID, type MealEntry } from './data'

/**
 * One meal a day, the same one for everybody, in the order of game.json. To add
 * meals, add them to the end, or every coming day changes.
 */
type Round = { id: string; answer: string; group: string }
const ROUNDS = GAME as Round[]
export const GUESSES = 3
const FIRST = Date.UTC(2026, 11, 22)

/** Today's number, from the reader's own date. The first was 22 December 2026. */
export function gameToday(d = new Date()) {
  return Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - FIRST) / 864e5) + 1)
}

/** The same numbers for everyone on the same day. */
function random(seed: number) {
  let t = seed * 2654435761
  return () => {
    t = (t + 0x6d2b79f5) | 0
    let x = Math.imul(t ^ (t >>> 15), 1 | t)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

const SNACKS = new Set(['icecream', 'shaveice', 'pie', 'bakery', 'beer', 'tea', 'popcorn', 'fruit', 'jerky'])

/** Six dishes, one right. No two are the same kind of food, so only one can be right. */
export function gameRound(n: number): { meal: MealEntry; answer: string; options: string[] } {
  const r = ROUNDS[(n - 1) % ROUNDS.length]
  const rand = random(n)
  const pool = ROUNDS.filter((x) => x.group !== r.group && SNACKS.has(x.group) === SNACKS.has(r.group))
  const picked: Round[] = [r]
  while (picked.length < 6) {
    const left = pool.filter((x) => !picked.some((p) => p.group === x.group))
    picked.push(left[Math.floor(rand() * left.length)])
  }
  const options = picked.map((x) => ({ a: x.answer, k: rand() })).sort((a, b) => a.k - b.k)
  return { meal: MEAL_BY_ID.get(r.id)!, answer: r.answer, options: options.map((o) => o.a) }
}

/** What has been guessed, by day. Kept in this browser and sent nowhere. */
const KEY = 'oe:play'
export type Played = Record<string, string[]>

export function readPlayed(): Played {
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '{}')
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Played) : {}
  } catch {
    return {}
  }
}

export function savePlayed(p: Played) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    // Private windows may refuse. Today's game still works until the page closes.
  }
}

export const won = (n: number, guesses: string[] | undefined) => Boolean(guesses?.includes(gameRound(n).answer))

/** Days in a row got right, ending today or yesterday. */
export function streak(p: Played, today: number) {
  let n = won(today, p[today]) ? today : today - 1
  let out = 0
  while (n > 0 && won(n, p[n])) {
    out++
    n--
  }
  return out
}
