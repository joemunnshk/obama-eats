import { useEffect, useMemo, useState } from 'react'
import {
  canEatAt,
  DAYS_WITH_MEAL,
  ENTRIES,
  MEAL_COUNT,
  MEAL_LABEL,
  MEAL_TYPES,
  matches,
  monthName,
  type Entry,
  type MealType,
} from './lib/data'
import { Tile } from './components/Tile'
import { Detail } from './components/Detail'

/** Filters live in the address, so any view can be linked to. */
type Filters = {
  q: string
  country: string
  state: string
  city: string
  year: string
  month: string
  meals: MealType[]
  venue: string
  sort: 'old' | 'new'
  empty: boolean
  eat: boolean
}

/** The United States is the default country (Joe, 15 Dec). "All" is a choice of its own. */
export const HOME = 'United States'

const DEFAULTS: Filters = {
  q: '',
  country: HOME,
  state: '',
  city: '',
  year: '',
  month: '',
  meals: [],
  venue: '',
  sort: 'old',
  empty: false,
  eat: false,
}

function readUrl(): Filters {
  const p = new URLSearchParams(window.location.search)
  return {
    q: p.get('q') ?? '',
    country: p.get('country') === 'all' ? '' : (p.get('country') ?? HOME),
    state: p.get('state') ?? '',
    city: p.get('city') ?? '',
    year: p.get('year') ?? '',
    month: p.get('month') ?? '',
    meals: (p.get('meal') ?? '').split(',').filter((m): m is MealType => MEAL_TYPES.includes(m as MealType)),
    venue: p.get('venue') ?? '',
    sort: p.get('sort') === 'new' ? 'new' : 'old',
    empty: p.get('empty') === '1',
    eat: p.get('eat') === '1',
  }
}

function writeUrl(f: Filters, open: string | null) {
  const p = new URLSearchParams()
  if (f.q) p.set('q', f.q)
  if (f.country !== HOME) p.set('country', f.country || 'all')
  if (f.state) p.set('state', f.state)
  if (f.city) p.set('city', f.city)
  if (f.year) p.set('year', f.year)
  if (f.month) p.set('month', f.month)
  if (f.meals.length) p.set('meal', f.meals.join(','))
  if (f.venue) p.set('venue', f.venue)
  if (f.sort !== 'old') p.set('sort', f.sort)
  if (f.empty) p.set('empty', '1')
  if (f.eat) p.set('eat', '1')
  if (open) p.set('open', open)
  const qs = p.toString()
  window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname)
}

const fmt = (n: number) => n.toLocaleString('en-GB')

export function App() {
  const [f, setF] = useState<Filters>(readUrl)
  const [open, setOpen] = useState<string | null>(() => new URLSearchParams(window.location.search).get('open'))
  const set = (patch: Partial<Filters>) => setF((old) => ({ ...old, ...patch }))

  useEffect(() => writeUrl(f, open), [f, open])

  const opts = useMemo(() => optionsFor(f), [f])

  const shown = useMemo(() => {
    const out = ENTRIES.filter((e) => {
      if (e.kind === 'day') {
        if (!f.empty || f.meals.length || f.venue || f.eat) return false
        if (f.country && e.country !== f.country) return false
        if (f.state && e.region !== f.state) return false
        if (f.city && e.city !== f.city) return false
        if (f.year && e.date.slice(0, 4) !== f.year) return false
        if (f.month && Number(e.date.slice(5, 7)) !== Number(f.month)) return false
        return matches(e, f.q)
      }
      return passes(e, f)
    })
    out.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'day' ? 1 : 0) - (b.kind === 'day' ? 1 : 0))
    if (f.sort === 'new') out.reverse()
    return out
  }, [f])

  const filtered = JSON.stringify({ ...f, sort: 'old' }) !== JSON.stringify({ ...DEFAULTS })
  const openEntry: Entry | undefined = open ? ENTRIES.find((e) => e.id === open) : undefined
  const mealsShown = shown.filter((e) => e.kind === 'meal').length

  const toggleMeal = (m: MealType) =>
    set({ meals: f.meals.includes(m) ? f.meals.filter((x) => x !== m) : [...f.meals, m] })

  return (
    <>
      <header className="masthead">
        <div className="masthead-inner">
          <h1 className="wordmark">
            Obama <span>Eats</span>
          </h1>
          <p className="standfirst">
            Every known meal of the 44th president, from the inaugural luncheon on 20 January 2009 to his last
            day in office.
          </p>
          <dl className="tally">
            <div>
              <dt>Meals recorded</dt>
              <dd>{fmt(MEAL_COUNT)}</dd>
            </div>
            <div>
              <dt>Days with a meal</dt>
              <dd>{fmt(DAYS_WITH_MEAL)}</dd>
            </div>
          </dl>
        </div>
      </header>

      <section className="filters" aria-label="Filters">
        <div className="filters-inner">
          <div className="filter-row">
            <label className="field field-search">
              <span className="field-label">Search</span>
              <input
                type="search"
                value={f.q}
                placeholder="Burger, Hanoi, Biden"
                onChange={(e) => set({ q: e.target.value })}
              />
            </label>
            <Select kind="country" label="Country" value={f.country} onChange={(v) => set({ country: v, state: '', city: '' })} options={opts.countries} all="All countries" />
            {/* A city list only makes sense inside one country. */}
            {/* States only for the US, where they are how people think of places. */}
            {f.country === 'United States' && (
              <Select kind="state" label="State" value={f.state} onChange={(v) => set({ state: v, city: '' })} options={opts.states} all="All states" />
            )}
            {f.country && (
              <Select label="City" value={f.city} onChange={(v) => set({ city: v })} options={opts.cities} all="All cities" />
            )}
            <Select narrow label="Year" value={f.year} onChange={(v) => set({ year: v })} options={opts.years} all="All years" />
            <Select
              label="Month"
              value={f.month}
              onChange={(v) => set({ month: v })}
              options={opts.months}
              labels={(v) => monthName(Number(v))}
              all="All months"
            />
            <Select label="Place" value={f.venue} onChange={(v) => set({ venue: v })} options={opts.venues} labels={cap} all="Any kind of place" />
            <label className="field">
              <span className="field-label">Order</span>
              <select value={f.sort} onChange={(e) => set({ sort: e.target.value as Filters['sort'] })}>
                <option value="old">Oldest first</option>
                <option value="new">Newest first</option>
              </select>
            </label>
          </div>

          <div className="filter-row filter-row-chips">
            <div className="chips" role="group" aria-label="Meal">
              {opts.mealTypes.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`chip chip-${m}`}
                  aria-pressed={f.meals.includes(m)}
                  onClick={() => toggleMeal(m)}
                >
                  <span className="dot" aria-hidden="true" />
                  {MEAL_LABEL[m]}
                </button>
              ))}
            </div>
            <label className="tick">
              <input type="checkbox" role="switch" checked={f.eat} onChange={(e) => setF((old) => prune({ ...old, eat: e.target.checked }))} />
              <span>Only places you can eat at</span>
            </label>
            <label className="tick">
              <input type="checkbox" role="switch" checked={f.empty} onChange={(e) => set({ empty: e.target.checked })} />
              <span>Days with no known meal</span>
            </label>
            <p className="count" aria-live="polite">
              {fmt(mealsShown)} {mealsShown === 1 ? 'meal' : 'meals'}
              {f.empty && ` and ${fmt(shown.length - mealsShown)} other days`}
              {filtered && (
                <button type="button" className="reset" onClick={() => setF(DEFAULTS)}>
                  Clear filters
                </button>
              )}
            </p>
          </div>
        </div>
      </section>

      <main className="grid">
        {shown.map((e) => (
          <Tile key={e.id} entry={e} onOpen={() => setOpen(e.id)} />
        ))}
        {shown.length === 0 && (
          <p className="empty">
            Nothing matches these filters.{' '}
            {!f.empty && 'Switch on "Days with no known meal" to see where he was on days without one.'}
          </p>
        )}
      </main>

      <footer className="footer">
        <p>
          A meal is listed only when a published source records it: press pool reports, the White House schedule,
          news coverage or official photographs. Each entry links to its sources. Obama Eats is an independent record and is not connected to Barack Obama or the Obama Foundation.
        </p>
      </footer>

      {openEntry && <Detail entry={openEntry} onClose={() => setOpen(null)} />}
    </>
  )
}

/** Clear any choice the dropdowns no longer offer, so the grid never goes blank for a hidden reason. */
function prune(f: Filters): Filters {
  // Drop choices one at a time, broadest first, until a meal is left.
  const order: Facet[] = ['venue', 'meals', 'month', 'city', 'state', 'year', 'country']
  let out = f
  for (const facet of order) {
    if (MEAL_ENTRIES.some((e) => passes(e, out))) break
    out = facet === 'meals' ? { ...out, meals: [] } : { ...out, [facet]: '' }
  }
  return out
}

type Facet = 'country' | 'state' | 'city' | 'year' | 'month' | 'venue' | 'meals'
type MealEntry = Extract<Entry, { kind: 'meal' }>

const MEAL_ENTRIES = ENTRIES.filter((e): e is MealEntry => e.kind === 'meal')

/** Whether a meal survives the filters, ignoring one of them when asked. */
function passes(e: MealEntry, f: Filters, skip?: Facet) {
  if (f.eat && !canEatAt(e)) return false
  if (skip !== 'meals' && f.meals.length && !f.meals.includes(e.meal)) return false
  if (skip !== 'venue' && f.venue && e.venueType !== f.venue) return false
  if (skip !== 'country' && f.country && e.country !== f.country) return false
  if (skip !== 'state' && f.state && e.region !== f.state) return false
  if (skip !== 'city' && f.city && e.city !== f.city) return false
  if (skip !== 'year' && f.year && e.date.slice(0, 4) !== f.year) return false
  if (skip !== 'month' && f.month && Number(e.date.slice(5, 7)) !== Number(f.month)) return false
  return matches(e, f.q)
}

/**
 * What each dropdown and chip offers: only values that would still leave a
 * meal, given every other filter (Joe, 15 Dec). Pick the UK and the years,
 * months, cities and kinds of place narrow to the UK's; pick 2016 and the
 * countries narrow to 2016's. The current choice always stays listed.
 */
function optionsFor(f: Filters) {
  const pool = (skip: Facet) => MEAL_ENTRIES.filter((e) => passes(e, f, skip))
  const list = (skip: Facet, pick: (e: MealEntry) => string, current: string) => {
    const vals = new Set(pool(skip).map(pick))
    if (current) vals.add(current)
    return [...vals].filter(Boolean).sort((a, b) => a.localeCompare(b))
  }
  const countries = list('country', (e) => e.country, f.country)
  const mealPool = pool('meals')
  return {
    // The United States first (Joe, 15 Dec), then A to Z.
    countries: countries.includes('United States')
      ? ['United States', ...countries.filter((c) => c !== 'United States')]
      : countries,
    states: list('state', (e) => e.region, f.state),
    cities: list('city', (e) => e.city, f.city),
    years: list('year', (e) => e.date.slice(0, 4), f.year),
    months: list('month', (e) => String(Number(e.date.slice(5, 7))), f.month).sort((a, b) => Number(a) - Number(b)),
    venues: list('venue', (e) => e.venueType, f.venue),
    mealTypes: MEAL_TYPES.filter((m) => f.meals.includes(m) || mealPool.some((e) => e.meal === m)),
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function Select({
  label,
  value,
  onChange,
  options,
  labels = (v) => v,
  all,
  narrow = false,
  kind,
}: {
  narrow?: boolean
  kind?: string
  label: string
  value: string
  onChange: (v: string) => void
  options: string[]
  labels?: (v: string) => string
  all: string
}) {
  const cls = ['field', narrow ? 'field-narrow' : '', kind ? `field-${kind}` : ''].filter(Boolean).join(' ')
  return (
    <label className={cls}>
      <span className="field-label">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{all}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {labels(o)}
          </option>
        ))}
      </select>
    </label>
  )
}
