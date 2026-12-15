import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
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
  // Places a reader can still eat at are the list people come for (Joe, 15 Dec).
  eat: true,
}

/**
 * Filter keys that an older link would set while leaving eat off the URL,
 * because eat used to default to off and was only written as eat=1.
 */
const LEGACY_FILTER_KEYS = ['q', 'country', 'state', 'city', 'year', 'month', 'meal', 'venue', 'sort', 'empty']

/**
 * Eat defaults to on. eat=1 and eat=0 are explicit. A link from before that
 * change omitted eat whenever it was off, so if it carries any other filter
 * and no eat param, eat stays off and the shared view does not change.
 * A bare address, or one that only opens a meal, gets the new default.
 */
function readEat(p: URLSearchParams): boolean {
  const v = p.get('eat')
  if (v === '0') return false
  if (v === '1') return true
  if (LEGACY_FILTER_KEYS.some((k) => p.has(k))) return false
  return true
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
    eat: readEat(p),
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
  // Eat is on unless the link says otherwise. Once any other filter is in
  // the URL, write eat=1 too, so this link is not read as an older one
  // that left eat off. Opening a meal on its own stays a short ?open= link.
  if (!f.eat) p.set('eat', '0')
  else if ([...p.keys()].length) p.set('eat', '1')
  if (open) p.set('open', open)
  const qs = p.toString()
  window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname)
}

const fmt = (n: number) => n.toLocaleString('en-GB')

export function App() {
  const [f, setF] = useState<Filters>(readUrl)
  const [open, setOpen] = useState<string | null>(() => new URLSearchParams(window.location.search).get('open'))
  /** Phones keep the dropdowns shut until Filters is tapped. Wide windows ignore this. */
  const [panel, setPanel] = useState(false)
  const dockRef = useRef<HTMLDivElement>(null)
  const set = (patch: Partial<Filters>) => setF((old) => ({ ...old, ...patch }))

  useEffect(() => writeUrl(f, open), [f, open])
  usePhoneChrome(dockRef)
  useEffect(() => {
    if (!panel) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !open) setPanel(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panel, open])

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

  const filtered = (Object.keys(DEFAULTS) as (keyof Filters)[]).some((k) => {
    const a = f[k]
    const b = DEFAULTS[k]
    return Array.isArray(a) ? a.join() !== (b as MealType[]).join() : a !== b
  })
  const openEntry: Entry | undefined = open ? ENTRIES.find((e) => e.id === open) : undefined
  const mealsShown = shown.filter((e) => e.kind === 'meal').length
  const dayCount = shown.length - mealsShown
  const mealWord = mealsShown === 1 ? 'meal' : 'meals'
  const countLabel = f.empty ? `${fmt(mealsShown)} ${mealWord} and ${fmt(dayCount)} other days` : `${fmt(mealsShown)} ${mealWord}`
  const chips = activeChips(f)
  const suggestDays = daysWouldHelp(f)

  const toggleMeal = (m: MealType) =>
    set({ meals: f.meals.includes(m) ? f.meals.filter((x) => x !== m) : [...f.meals, m] })

  const clearAll = () => setF(DEFAULTS)

  const clearChip = (chip: ActiveChip) =>
    setF((old) => (chip.key === 'eat' ? prune({ ...old, eat: true }) : { ...old, ...chip.patch }))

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

      <section className={`filters${panel ? ' is-open' : ''}`} aria-label="Filters">
        <button type="button" className="filter-scrim" aria-hidden="true" tabIndex={-1} onClick={() => setPanel(false)} />
        <div className="filters-inner">
          <div className="filter-panel" id="filter-panel">
            <div className="filter-row filter-row-fields">
              <SearchField className="field-search-desktop" value={f.q} onChange={(q) => set({ q })} />
              {/* Each pair keeps its seats on a phone. State stays put when the
                  country is not the US, and Order keeps the left seat of the
                  last row, so picking a country does not reshuffle the grid. */}
              <div className="filter-pairs">
                <div className="pair pair-place">
                  <Select kind="country" label="Country" value={f.country} onChange={(v) => set({ country: v, state: '', city: '' })} options={opts.countries} all="All countries" />
                  <Select
                    kind="state"
                    label="State"
                    inactive={f.country !== 'United States'}
                    value={f.country === 'United States' ? f.state : ''}
                    onChange={(v) => set({ state: v, city: '' })}
                    options={f.country === 'United States' ? opts.states : []}
                    all={f.country === 'United States' ? 'All states' : 'US only'}
                  />
                </div>
                <div className="pair">
                  <Select
                    label="City"
                    inactive={!f.country}
                    value={f.country ? f.city : ''}
                    onChange={(v) => set({ city: v })}
                    options={f.country ? opts.cities : []}
                    all={f.country ? 'All cities' : 'Pick a country'}
                  />
                  <Select narrow label="Year" value={f.year} onChange={(v) => set({ year: v })} options={opts.years} all="All years" />
                </div>
                <div className="pair">
                  <Select
                    label="Month"
                    value={f.month}
                    onChange={(v) => set({ month: v })}
                    options={opts.months}
                    labels={(v) => monthName(Number(v))}
                    all="All months"
                  />
                  <Select label="Place" value={f.venue} onChange={(v) => set({ venue: v })} options={opts.venues} labels={cap} all="Any kind of place" />
                </div>
                <div className="pair">
                  <label className="field field-order">
                    <span className="field-label">Order</span>
                    <select value={f.sort} onChange={(e) => set({ sort: e.target.value as Filters['sort'] })}>
                      <option value="old">Oldest first</option>
                      <option value="new">Newest first</option>
                    </select>
                  </label>
                  <div className="pair-spacer" aria-hidden="true" />
                </div>
              </div>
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
              <div className="toggles">
                <label className="tick">
                  <input type="checkbox" role="switch" checked={f.eat} onChange={(e) => setF((old) => prune({ ...old, eat: e.target.checked }))} />
                  <span>Only places you can eat at</span>
                </label>
                <label className="tick">
                  <input type="checkbox" role="switch" checked={f.empty} onChange={(e) => set({ empty: e.target.checked })} />
                  <span>Days with no known meal</span>
                </label>
              </div>
              <p className="count count-desktop" aria-live="polite">
                {countLabel}
                {filtered && (
                  <button type="button" className="reset" onClick={clearAll}>
                    Clear filters
                  </button>
                )}
              </p>
            </div>
          </div>

          {/* Phones: this is the bottom bar. Search, Filters and the count
              live here, and the block above is not sticky, so the two do
              not each take a row of the screen. */}
          <div className="phone-dock" ref={dockRef}>
            {chips.length > 0 && (
              <div className="active-chips">
                {chips.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    className={`active-chip${c.meal ? ` chip-${c.meal}` : ''}`}
                    aria-label={c.key === 'eat' ? 'Show only places you can eat at' : `Remove ${c.label}`}
                    onClick={() => clearChip(c)}
                  >
                    {c.meal && <span className="dot" aria-hidden="true" />}
                    <span>{c.label}</span>
                    <span className="active-chip-x" aria-hidden="true">
                      ×
                    </span>
                  </button>
                ))}
                <button type="button" className="reset" onClick={clearAll}>
                  Clear
                </button>
              </div>
            )}
            <div className="dock-row">
              <SearchField value={f.q} onChange={(q) => set({ q })} />
              <button
                type="button"
                className={`filters-toggle${panel ? ' is-on' : ''}`}
                aria-expanded={panel}
                aria-controls="filter-panel"
                onClick={() => setPanel((openPanel) => !openPanel)}
              >
                <svg className="filters-icon" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                  <path d="M2 4.5h6M11 4.5h3M2 11.5h2M7 11.5h7" />
                  <circle cx="9.5" cy="4.5" r="1.5" />
                  <circle cx="5.5" cy="11.5" r="1.5" />
                </svg>
                {chips.length ? `Filters (${chips.length})` : 'Filters'}
              </button>
              <p className="count count-mobile" aria-live="polite" aria-label={countLabel}>
                <span>
                  {fmt(mealsShown)} {mealWord}
                </span>
                {f.empty && <span className="count-days">{fmt(dayCount)} days</span>}
              </p>
            </div>
          </div>
        </div>
      </section>

      <main className="grid">
        {shown.map((e) => (
          <Tile key={e.id} entry={e} onOpen={() => setOpen(e.id)} />
        ))}
        {shown.length === 0 && (
          <div className="empty">
            <p>
              {f.q.trim() ? `Nothing matches "${f.q.trim()}".` : 'Nothing matches these filters.'}
              {suggestDays && ' Switch on "Days with no known meal" to see where he was on days without one.'}
            </p>
            {filtered && (
              <button type="button" className="reset" onClick={clearAll}>
                Clear filters
              </button>
            )}
          </div>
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

type ActiveChip = { key: string; label: string; meal?: MealType; patch: Partial<Filters> }

/** Choices that differ from the starting view, so a phone can dismiss one of them. */
function activeChips(f: Filters): ActiveChip[] {
  const chips: ActiveChip[] = []
  for (const m of MEAL_TYPES) {
    if (f.meals.includes(m)) chips.push({ key: m, label: MEAL_LABEL[m], meal: m, patch: { meals: f.meals.filter((x) => x !== m) } })
  }
  if (f.country !== HOME) chips.push({ key: 'country', label: f.country || 'All countries', patch: { country: HOME, state: '', city: '' } })
  if (f.state) chips.push({ key: 'state', label: f.state, patch: { state: '', city: '' } })
  if (f.city) chips.push({ key: 'city', label: f.city, patch: { city: '' } })
  if (f.year) chips.push({ key: 'year', label: f.year, patch: { year: '' } })
  if (f.month) chips.push({ key: 'month', label: monthName(Number(f.month)), patch: { month: '' } })
  if (f.venue) chips.push({ key: 'venue', label: cap(f.venue), patch: { venue: '' } })
  if (f.sort !== 'old') chips.push({ key: 'sort', label: 'Newest first', patch: { sort: 'old' } })
  if (f.empty) chips.push({ key: 'empty', label: 'No known meal', patch: { empty: false } })
  if (!f.eat) chips.push({ key: 'eat', label: 'All places', patch: { eat: true } })
  return chips
}

/**
 * The empty-days switch only helps when it would actually list days.
 * A search that already matches nothing still has to match those days,
 * and days stay hidden while a meal, a kind of place, or "only places
 * you can eat at" is on.
 */
function daysWouldHelp(f: Filters): boolean {
  if (f.q.trim() || f.empty || f.meals.length || f.venue || f.eat) return false
  return ENTRIES.some((e) => {
    if (e.kind !== 'day') return false
    if (f.country && e.country !== f.country) return false
    if (f.state && e.region !== f.state) return false
    if (f.city && e.city !== f.city) return false
    if (f.year && e.date.slice(0, 4) !== f.year) return false
    if (f.month && Number(e.date.slice(5, 7)) !== Number(f.month)) return false
    return true
  })
}

/**
 * Phones: how much of the layout viewport the browser chrome or the
 * keyboard covers along the bottom. position:fixed; bottom:0 is that
 * layout edge. On iPhone Safari the address bar and the keyboard sit
 * over it, and the layout viewport does not always shrink to match.
 * --chrome-bottom is that covered strip, measured from the visual
 * viewport. A zoomed page keeps the last inset. --dock-h is the bar
 * itself, so the last meals can scroll clear of it.
 */
function usePhoneChrome(dockRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const root = document.documentElement
    const phone = window.matchMedia('(max-width: 640px)')
    let frame = 0
    let lastChrome = ''

    const applyChrome = () => {
      frame = 0
      const vv = window.visualViewport
      if (!phone.matches || !vv) {
        if (lastChrome) {
          lastChrome = ''
          root.style.removeProperty('--chrome-bottom')
        }
        return
      }
      if (vv.scale > 1.01) return
      const covered = window.innerHeight - vv.height - vv.offsetTop
      const inset = covered < 1.5 ? 0 : Math.round(covered)
      const next = `${inset}px`
      if (next === lastChrome) return
      lastChrome = next
      root.style.setProperty('--chrome-bottom', next)
    }

    const applyDock = () => {
      const el = dockRef.current
      if (!phone.matches || !el) {
        root.style.removeProperty('--dock-h')
        return
      }
      root.style.setProperty('--dock-h', `${Math.ceil(el.getBoundingClientRect().height)}px`)
    }

    const scheduleChrome = () => {
      if (!frame) frame = window.requestAnimationFrame(applyChrome)
    }

    applyChrome()
    applyDock()
    const ro = new ResizeObserver(applyDock)
    if (dockRef.current) ro.observe(dockRef.current)
    phone.addEventListener('change', scheduleChrome)
    phone.addEventListener('change', applyDock)
    window.visualViewport?.addEventListener('resize', scheduleChrome)
    window.visualViewport?.addEventListener('scroll', scheduleChrome)
    window.addEventListener('resize', scheduleChrome)
    window.addEventListener('scroll', scheduleChrome, { passive: true })
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      ro.disconnect()
      phone.removeEventListener('change', scheduleChrome)
      phone.removeEventListener('change', applyDock)
      window.visualViewport?.removeEventListener('resize', scheduleChrome)
      window.visualViewport?.removeEventListener('scroll', scheduleChrome)
      window.removeEventListener('resize', scheduleChrome)
      window.removeEventListener('scroll', scheduleChrome)
      root.style.removeProperty('--chrome-bottom')
      root.style.removeProperty('--dock-h')
    }
  }, [dockRef])
}

function SearchField({ value, onChange, className = '' }: { value: string; onChange: (v: string) => void; className?: string }) {
  return (
    <div className={`field field-search ${className}`}>
      <label>
        <span className="field-label">Search</span>
        <span className="search-field">
          <svg className="search-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M10.6 10.6 14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={value}
            placeholder="Burger, Hanoi, Biden"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            onChange={(e) => onChange(e.target.value)}
          />
        </span>
      </label>
      {value && (
        <button type="button" className="search-clear" aria-label="Clear search" onClick={() => onChange('')}>
          <svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </div>
  )
}

function Select({
  label,
  value,
  onChange,
  options,
  labels = (v) => v,
  all,
  narrow = false,
  kind,
  inactive = false,
}: {
  narrow?: boolean
  kind?: string
  label: string
  value: string
  onChange: (v: string) => void
  options: string[]
  labels?: (v: string) => string
  all: string
  /** Keeps the seat in the phone grid when the choice does not apply. */
  inactive?: boolean
}) {
  const cls = ['field', narrow ? 'field-narrow' : '', kind ? `field-${kind}` : '', inactive ? 'is-na' : ''].filter(Boolean).join(' ')
  return (
    <label className={cls}>
      <span className="field-label">{label}</span>
      <select value={value} disabled={inactive} onChange={(e) => onChange(e.target.value)}>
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
