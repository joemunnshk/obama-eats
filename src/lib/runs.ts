import { type Entry } from './data'

/** Two or more days in a row with no known meal, shown as one box. */
export type DayRun = { kind: 'run'; id: string; from: string; to: string; days: number }

const DAY = 86_400_000

/**
 * Joins empty days that follow each other, so the list reads as meals with
 * gaps between them rather than pages of blank boxes. Works in either date
 * order. A run the reader has opened stays as single days.
 */
export function joinDays(list: Entry[], opened: ReadonlySet<string>): (Entry | DayRun)[] {
  const out: (Entry | DayRun)[] = []
  let run: Entry[] = []
  const flush = () => {
    if (run.length > 1) {
      const dates = run.map((d) => d.date).sort()
      const id = `run-${dates[0]}-${dates[dates.length - 1]}`
      if (opened.has(id)) out.push(...run)
      else out.push({ kind: 'run', id, from: dates[0], to: dates[dates.length - 1], days: run.length })
    } else out.push(...run)
    run = []
  }
  for (const e of list) {
    const last = run[run.length - 1]
    if (e.kind !== 'day' || (last && Math.abs(Date.parse(e.date) - Date.parse(last.date)) !== DAY)) flush()
    if (e.kind === 'day') run.push(e)
    else out.push(e)
  }
  flush()
  return out
}
