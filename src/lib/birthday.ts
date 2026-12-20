import { hasDish, MEALS_ONLY, monthName, storyScore, type MealEntry } from './data'

export const DAYS_IN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

const two = (n: number) => String(n).padStart(2, '0')

export const dayKey = (month: number, day: number) => `${two(month)}-${two(day)}`

/** Every day of the year as MM-DD, 29 February included. */
export const CALENDAR: string[] = DAYS_IN.flatMap((n, m) => Array.from({ length: n }, (_, d) => dayKey(m + 1, d + 1)))

/** The tab's title. It does not promise a meal on a day that has none. */
export const birthdayTitle = (key: string) =>
  `Obama's meal ${birthdayMeal(key).exact ? 'on' : 'closest to'} ${dayName(key)} | Obama Eats`

/** "29 May" */
export const dayName = (key: string) => `${Number(key.slice(3))} ${monthName(Number(key.slice(0, 2)))}`

const byDay = new Map<string, MealEntry[]>()
for (const m of MEALS_ONLY) {
  const k = m.date.slice(5)
  byDay.set(k, [...(byDay.get(k) ?? []), m])
}

/**
 * The meal for a birthday: the best story on that date where somebody
 * reported the food, since the question is what he ate. When no year has one,
 * the closest date that does, and `exact` is false so the page can say so.
 * `others` is everything else on the date itself.
 */
export function birthdayMeal(key: string): { meal: MealEntry; others: MealEntry[]; exact: boolean } {
  const i = CALENDAR.indexOf(key)
  const at = (n: number) => byDay.get(CALENDAR[(n + CALENDAR.length) % CALENDAR.length]) ?? []
  for (let off = 0; off < CALENDAR.length; off++) {
    const found = (off === 0 ? at(i) : [...at(i - off), ...at(i + off)]).filter(hasDish)
    if (!found.length) continue
    const meal = found.reduce((a, b) => (storyScore(b) > storyScore(a) ? b : a))
    return { meal, exact: off === 0, others: at(i).filter((m) => m !== meal) }
  }
  throw new Error(`no meal near ${key}`)
}

/** The reader's own date, as MM-DD. Only call it in the browser. */
export function todayKey() {
  const d = new Date()
  return dayKey(d.getMonth() + 1, d.getDate())
}
