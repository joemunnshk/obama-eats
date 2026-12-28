import { Contribution } from './components/Contribution'
import { restaurants } from './lib/restaurants'
import { HomeExtras, Appearance } from './components/HomeExtras'
import { foodTier, isMenu, photoBadge } from './lib/data'
import RestaurantPage from './components/Restaurant'
import { Guides } from './components/Guides'
import { guideByPath } from './lib/guides'
import { Fragment, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import {
  mayEatAt,
  randomOpenMeal,
  isPicked,
  canEatAt,
  plainVenue,
  ENTRIES,
  MEAL_COUNT,
  OPEN_PLACES,
  storyScore,
  MEAL_LABEL,
  MEAL_TYPES,
  MEAL_BY_ID,
  photoSrc,
  shortDate,
  type Entry,
  type MealEntry,
  type MealType,
} from './lib/data'
import { knownMiss, matches, search as readSearch, searchTier, TRY } from './lib/search'
import { SearchField } from './components/SearchField'
import { RunTile, Tile } from './components/Tile'
import { joinDays, type DayRun } from './lib/runs'
import { Detail } from './components/Detail'
import { MealPage } from './components/MealPage'
import { BirthdayPage } from './components/BirthdayPage'
import { BirthdayPicker } from './components/BirthdayPicker'
import { BeenPage } from './components/BeenPage'
import { PlayPage } from './components/PlayPage'
import { MealAnchor } from './components/MealAnchor'
import { StatsPage } from './components/StatsPage'
import { PrivacyPage, SupportPage } from './components/InfoPages'
import { birthdayMeal, birthdayTitle, todayKey } from './lib/birthday'
import { placeKey, useBeen } from './lib/been'
import { GridIcon, PinIcon, ShuffleIcon } from './components/Icons'
import { FACT_BY_KEY } from './lib/stats'
import { SavedPage, UndoSave } from './components/Saved'
import { useSaved } from './app/saved'
import { EVENT, isPlainClick, mealPath, navigate, parseRoute, useLocation } from './lib/route'
import { EMAIL } from './lib/site'

const Timeline = lazy(() => import('./components/Timeline'))
const MapView = lazy(() => import('./components/MapView'))
const NearPage = lazy(() => import('./components/NearPage'))
// The iPhone app's own pages and tab bar. The website's build leaves them out.
const TabBar = __APP__ ? lazy(() => import('./app/TabBar').then((m) => ({ default: m.TabBar }))) : null
const MorePage = __APP__ ? lazy(() => import('./app/Pages').then((m) => ({ default: m.MorePage }))) : null
const CreditsPage = __APP__ ? lazy(() => import('./app/Pages').then((m) => ({ default: m.CreditsPage }))) : null

const SITE_TITLE = 'Obama Eats: every known meal of the Obama presidency'

/** Filters live in the address, so any view can be linked to. */
const evidence = {
  reported: 'Reported meals only', order: 'Order documented', photo: 'Original photo', open: 'Confirmed open', company: 'Named companions'
}
type Evidence = keyof typeof evidence
type Filters = {
  evidence: Evidence[]
  q: string
  country: string
  state: string
  city: string
  year: string
  meals: MealType[]
  venue: string
  sort: 'best' | 'old' | 'new'
  empty: boolean
  saved: boolean
  savedIds?: ReadonlySet<string>
  eat: boolean
}

/** Every country is the starting view (Joe, 17 Dec). A country named in the
 *  address is still that country. "all" is how older links wrote every country. */
const DEFAULTS: Filters = {
  evidence: [],
  q: '',
  country: '',
  state: '',
  city: '',
  year: '',
  meals: [],
  venue: '',
  // The strongest stories first, so the opening screen earns the scroll.
  sort: 'best',
  empty: false,
  // Off, so a search finds every meal (Joe, 20 Dec). It hid most of them.
  saved: false,
  eat: false,
}

function readUrl(search: string = window.location.search): Filters {
  const p = new URLSearchParams(search)
  return {
    evidence: p.getAll('show').filter((x): x is Evidence => Object.hasOwn(evidence,x)),
    q: p.get('q') ?? '',
    country: readCountry(p.get('country')),
    state: p.get('state') ?? '',
    city: p.get('city') ?? '',
    year: p.get('year') ?? '',
    meals: (p.get('meal') ?? '').split(',').filter((m): m is MealType => MEAL_TYPES.includes(m as MealType)),
    venue: p.get('venue') ?? '',
    sort: p.get('sort') === 'new' ? 'new' : p.get('sort') === 'old' || p.get('empty') === '1' ? 'old' : 'best',
    // Empty days have no meal or place, so a link asking for both shows the meals.
    empty: p.get('empty') === '1' && !p.has('show') && p.get('eat') !== '1' && p.get('saved') !== '1' && !p.get('meal') && !p.get('venue'),
    saved: p.get('saved') === '1',
    eat: p.get('eat') === '1',
  }
}

/** Missing, or the older explicit "all", means every country. Anything else is that country. */
function readCountry(raw: string | null): string {
  if (!raw || raw === 'all') return ''
  return raw
}

function buildSearch(f: Filters, open: string | null) {
  const p = new URLSearchParams()
  f.evidence.forEach(x=>p.append('show',x))
  if (f.q) p.set('q', f.q)
  if (f.country) p.set('country', f.country)
  if (f.state) p.set('state', f.state)
  if (f.city) p.set('city', f.city)
  if (f.year) p.set('year', f.year)
  if (f.meals.length) p.set('meal', f.meals.join(','))
  if (f.venue) p.set('venue', f.venue)
  if (f.sort !== 'best') p.set('sort', f.sort)
  if (f.empty) p.set('empty', '1')
  if (f.saved) p.set('saved', '1')
  if (f.eat) p.set('eat', '1')
  if (open) p.set('open', open)
  return p.toString()
}

function desiredUrl(f: Filters, open: string | null, path: string) {
  const qs = buildSearch(f, open)
  return qs ? `${path}?${qs}` : path
}

const fmt = (n: number) => n.toLocaleString('en-GB')

/**
 * The whole site. `url` is the address being shown: the browser's on the
 * client, and the page being prerendered by scripts/prerender.mjs.
 */
export function App({ url }: { url: string }) {
  const loc = useLocation(url)
  const [pathname, search = ''] = loc.split(/(?=\?)/)
  const route = parseRoute(pathname)
  const restaurant = route.page === 'restaurant' ? restaurants.get(route.path) : undefined
  const guide = route.page === 'guide' ? guideByPath.get(route.path) : undefined
  const meal = route.page === 'meal' ? MEAL_BY_ID.get(route.id) : undefined
  const birthday = route.page === 'birthday' ? route.day : undefined
  const listing = route.page === 'grid' || route.page === 'map'
  const listPath = route.page === 'map' ? '/map/' : '/'
  // Once drawn, the grid stays mounted so Back is instant. A visitor who lands
  // on a meal page is not sent every tile on the front page as well.
  const gridSeen = useRef(listing)
  if (listing) gridSeen.current = true

  const [filters, setF] = useState<Filters>(() => readUrl(search))
  const saved = useSaved()
  const f = useMemo(() => filters.saved ? { ...filters, savedIds: new Set(saved) } : filters, [filters, saved])
  const [open, setOpen] = useState<string | null>(() => new URLSearchParams(search).get('open'))
  /** Phones keep the dropdowns shut until Filters is tapped. Wide windows ignore this. */
  const [explore, setExplore] = useState(false)
  useEffect(() => setExplore(false), [loc])
  const [panel, setPanel] = useState(false)
  const dockRef = useRef<HTMLDivElement>(null)
  const filtersRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const listScroll = useRef(0)
  const set = (patch: Partial<Filters>) => setF((old) => settle({ ...old, ...patch }, patch))

  const closeMeal = useCallback(() => {
    // A meal we opened sits on top of the history stack, so Back, the phone
    // gesture, and the close button all return to the same filtered page.
    if (window.history.state?.meal) window.history.back()
    else setOpen(null)
  }, [])

  useEffect(() => {
    const onPop = () => {
      // Only the grid and the map have filters; the grid keeps the ones it had.
      const page = parseRoute(window.location.pathname).page
      if (page !== 'grid' && page !== 'map') return
      const nextOpen = new URLSearchParams(window.location.search).get('open')
      const y = window.history.state?.scrollY
      if (typeof y === 'number') listScroll.current = y
      setF(readUrl())
      setOpen(nextOpen)
      if (!nextOpen && typeof y === 'number') requestAnimationFrame(() => window.scrollTo(0, y))
    }
    window.addEventListener('popstate', onPop)
    window.addEventListener(EVENT, onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      window.removeEventListener(EVENT, onPop)
    }
  }, [])

  // Old links opened a meal in a dialog with ?open=<id>. Meals have pages now.
  useEffect(() => {
    if (open && MEAL_BY_ID.has(open)) {
      setOpen(null)
      navigate(mealPath(open), { replace: true })
    }
  }, [open])

  useEffect(() => {
    document.title = meal
      ? `${meal.venue}, ${shortDate(meal.date)} | Obama Eats`
      : restaurant ? restaurant.title + ' | Obama Eats'
      : route.page === 'timeline' ? 'Presidential timeline | Obama Eats'
      : route.page === 'guide' ? (guide?.title ?? 'City guides & collections') + ' | Obama Eats'
      : route.page === 'saved' ? 'Saved meals | Obama Eats'
      : route.page === 'map'
        ? 'Map | Obama Eats'
        : route.page === 'near'
          ? 'Your nearest Obama meal | Obama Eats'
          : route.page === 'today'
            ? 'On this day | Obama Eats'
          : route.page === 'play'
            ? 'What did Obama order? The daily game | Obama Eats'
          : route.page === 'been'
            ? 'How many have you eaten at? | Obama Eats'
          : birthday
            ? birthdayTitle(birthday)
            : route.page === 'stats'
              ? 'Obama\u2019s presidency, by what he ate | Obama Eats'
              : route.page === 'privacy'
                ? 'Privacy | Obama Eats'
                : route.page === 'support'
                  ? 'Support | Obama Eats'
                  : SITE_TITLE
  }, [meal, route.page, birthday, guide, restaurant])

  useEffect(() => {
    // Only the grid and the map keep their filters in the address.
    if (!listing) return
    const desired = desiredUrl(f, open, listPath)
    const current = window.location.pathname + window.location.search
    if (current === desired) return
    const currentOpen = new URLSearchParams(window.location.search).get('open')
    if (open && open !== currentOpen) {
      const y = listScroll.current
      window.history.replaceState({ ...(window.history.state ?? {}), scrollY: y }, '', current)
      window.history.pushState({ meal: true, scrollY: y }, '', desired)
    } else {
      window.history.replaceState(window.history.state, '', desired)
    }
  }, [f, open, listing, listPath])

  useEffect(() => {
    if (!listing || open || panel) return
    const focusSearch = (ev: KeyboardEvent) => {
      if (ev.key !== '/' || ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey || ev.isComposing ||
          (ev.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return
      const field = [...document.querySelectorAll<HTMLInputElement>('.field-search input')].find((el) => el.getClientRects().length)
      if (field) {
        ev.preventDefault()
        field.focus()
      }
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [listing, open, panel])

  usePhoneChrome(dockRef)
  useStickyFilters(filtersRef)
  useFilterSheet(panel, filtersRef, toggleRef)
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
        if (f.evidence.length || !f.empty || f.meals.length || f.venue || f.saved || f.eat) return false
        if (f.country && e.country !== f.country) return false
        if (f.state && e.region !== f.state) return false
        if (f.city && e.city !== f.city) return false
        if (f.year && e.date.slice(0, 4) !== f.year) return false
        return matches(e, f.q)
      }
      return passes(e, f)
    })
    out.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'day' ? 1 : 0) - (b.kind === 'day' ? 1 : 0))
    if (f.sort === 'new') out.reverse()
    // A stable sort, so equal stories stay in date order and empty days go last.
    // A search puts whole-word matches ahead of those, best answer first.
    if (f.sort === 'best') {
      const tier = new Map(out.map((e) => [e, searchTier(e, f.q)]))
      out.sort((a, b) => tier.get(b)! - tier.get(a)! || rank(b) - rank(a))
    }
    return out
  }, [f])

  const mapMeals = useMemo(() => shown.filter((e): e is MealEntry => e.kind === 'meal'), [shown])
  const filtered = (Object.keys(DEFAULTS) as (keyof Filters)[]).some((k) => {
    const a = f[k]
    const b = DEFAULTS[k]
    return Array.isArray(a) ? a.join() !== (b as MealType[]).join() : a !== b
  })
  // The dialog is for days with no known meal. Meals open their own page.
  const openEntry: Entry | undefined = open ? ENTRIES.find((e) => e.id === open && e.kind === 'day') : undefined

  const been = useBeen()
  // Runs of empty days the reader has opened up, by their first day.
  const [openRuns, setOpenRuns] = useState<ReadonlySet<string>>(new Set())
  const [more, setMore] = useState<{ key: string; limits: Record<string, number> }>({ key: '', limits: {} })

  // The last place Random landed on, so two clicks running never give the same one.
  const lastRandom = useRef<string | undefined>(undefined)

  const openMeal = (id: string) => {
    // Remember where the list was, so Back lands on the same tile.
    window.history.replaceState({ ...(window.history.state ?? {}), scrollY: window.scrollY }, '', window.location.href)
    navigate(mealPath(id), { fromGrid: true })
    window.scrollTo(0, 0)
  }

  const backToList = () => {
    if (window.history.state?.fromGrid) window.history.back()
    else {
      navigate('/')
      window.scrollTo(0, 0)
    }
  }

  // The front page as a first visitor sees it: no filters, at the top.
  const goHome = () => {
    setF(DEFAULTS)
    setPanel(false)
    if (window.location.pathname + window.location.search !== '/') navigate('/')
    window.scrollTo(0, 0)
  }

  const view = (to: 'grid' | 'map') => (ev: React.MouseEvent) => {
    if (!isPlainClick(ev)) return
    ev.preventDefault()
    const qs = buildSearch(f, null)
    navigate((to === 'map' ? '/map/' : '/') + (qs ? `?${qs}` : ''))
  }
  const viewHref = (to: 'grid' | 'map') => {
    const qs = buildSearch(f, null)
    return (to === 'map' ? '/map/' : '/') + (qs ? `?${qs}` : '')
  }
  const goRandom = () => {
    const m = randomOpenMeal(meal ? `${meal.venue}|${meal.city}` : lastRandom.current)
    lastRandom.current = `${m.venue}|${m.city}`
    if (listing) return openMeal(m.id)
    // From another meal: Back returns to that meal, and All meals to the list.
    navigate(mealPath(m.id))
    window.scrollTo(0, 0)
  }

  const views = (
    <nav className="views" aria-label="View">
      <a href={viewHref('grid')} aria-current={route.page === 'grid' ? 'page' : undefined} onClick={view('grid')}>
        Grid
      </a>
      <a href={viewHref('map')} aria-current={route.page === 'map' ? 'page' : undefined} onClick={view('map')}>
        Map
      </a>
    </nav>
  )

  if ((route.page === 'meal' && !meal) || route.page === 'missing') {
    return (
      <>
        <CompactMasthead onHome={goHome} />
        <main className="not-found">
          <h1>Nothing on the menu here</h1>
          <p>
            This address does not match a page on Obama Eats. <a href="/">See every meal</a>.
          </p>
        </main>
        <Footer />
      </>
    )
  }
  const mealsShown = shown.filter((e) => e.kind === 'meal').length
  const mealWord = mealsShown === 1 ? 'meal' : 'meals'
  const countLabel = `${fmt(mealsShown)} ${mealWord}`
  // Untouched, the front page is a few short shelves. Filtered, it is one list.
  // Either way it opens short; what was opened stays open on the way Back.
  const sections: { title: string; entries: (Entry | DayRun)[]; first: number }[] = filtered
    ? [{ title: '', entries: f.empty ? joinDays(shown, openRuns) : shown, first: FLAT }]
    : shelves(shown, been)
  const listKey = buildSearch(f, null)
  const hints = widenHints(f)
  const chips = activeChips(f)
  const suggestDays = daysWouldHelp(f)
  const read = readSearch(f.q)
  const miss = shown.length === 0 ? knownMiss(f.q) : undefined
  // How many meals a suggested search would show, with the other filters kept.
  const countFor = (q: string) => MEAL_ENTRIES.filter((e) => passes(e, { ...f, q })).length
  const ideas = shown.length === 0 && f.q.trim() ? (miss ? [miss.instead] : read.parts.length ? read.parts : TRY).filter((q) => countFor(q)) : []

  const toggleMeal = (m: MealType) =>
    set({ meals: f.meals.includes(m) ? f.meals.filter((x) => x !== m) : [...f.meals, m] })

  const clearAll = () => setF(DEFAULTS)

  const clearChip = (chip: ActiveChip) =>
    setF((old) => ({ ...old, ...chip.patch }))

  return (
    <>
      <UndoSave />
      {meal && (
        <>
          <CompactMasthead onHome={goHome} />
          <MealPage meal={meal} onBack={backToList} onRandom={goRandom} />
        </>
      )}

      {restaurant && <><CompactMasthead onHome={goHome}/><RestaurantPage key={restaurant.path} page={restaurant}/></>}
      {route.page === 'timeline' && <><CompactMasthead onHome={goHome}/><Suspense fallback={<p>Loading timeline…</p>}><Timeline/></Suspense></>}
      {route.page === 'guide' && <><CompactMasthead onHome={goHome} /><Guides key={route.path} guide={guide} /></>}
      {birthday && (
        <>
          <CompactMasthead onHome={goHome} />
          <BirthdayPage day={birthday} />
        </>
      )}
      {route.page === 'today' && (
        <>
          <CompactMasthead onHome={goHome} />
          <BirthdayPage day={todayKey()} today />
        </>
      )}
      {route.page === 'stats' && (
        <>
          <CompactMasthead onHome={goHome} />
          <StatsPage first={route.fact} />
        </>
      )}
      {route.page === 'play' && (
        <>
          <CompactMasthead onHome={goHome} />
          <PlayPage />
        </>
      )}
      {route.page === 'been' && (
        <>
          <CompactMasthead onHome={goHome} />
          <BeenPage />
        </>
      )}
      {route.page === 'near' && (
        <>
          <CompactMasthead onHome={goHome} />
          <Suspense fallback={<div className="meal-page" />}>
            <NearPage />
          </Suspense>
        </>
      )}

      {(route.page === 'privacy' || route.page === 'support') && (
        <>
          <CompactMasthead onHome={goHome} />
          {route.page === 'privacy' ? <PrivacyPage /> : <SupportPage />}
        </>
      )}
      {route.page === 'saved' && <><CompactMasthead onHome={goHome} /><SavedPage /></>}
      {MorePage && CreditsPage && (route.page === 'more' || route.page === 'credits') && (
        <>
          <CompactMasthead onHome={goHome} />
          <Suspense fallback={<div className="meal-page" />}>
            {route.page === 'more' ? <MorePage /> : <CreditsPage />}
          </Suspense>
        </>
      )}

      <div className="listing" hidden={!listing}>
      <header className={`masthead${route.page === 'map' ? ' masthead-map' : ''}`}>
        <div className="masthead-inner">
          <div className="masthead-name">
            <h1>
              <Wordmark onHome={goHome} />
            </h1>
            <p className="standfirst">
              Eat where the 44th president ate.<span> {fmt(OPEN_PLACES)} of the places he went are still open, from burger bars to
              Tokyo sushi. Every known meal is here too: {fmt(MEAL_COUNT)} of them, each with its sources.</span>
            </p>
            <p className="mobile-counts">{fmt(MEAL_COUNT)} meals · {fmt(OPEN_PLACES)} places still open</p>
          </div>
          <nav className="mobile-nav" aria-label="Explore meals">
            <HookLink href="/near/">Near me</HookLink>
            <HookLink href="/guides/">Guides</HookLink>
            {!__APP__ && <HookLink href="/saved/">Saved</HookLink>}
            <button type="button" aria-expanded={explore} aria-controls="explore-links" onClick={() => setExplore(!explore)}>
              More <span aria-hidden="true">⌄</span>
            </button>
          </nav>
          <Opener />
          <div className="hook" id="explore-links">
            <div className="home-paths"><HookLink href="/near/">Eat like Obama</HookLink><HookLink href="/timeline/">Explore the presidency</HookLink></div>
            <BirthdayPicker title="What did Obama eat on your birthday?" />
            <div className="hook-links">
            <HookLink href="/guides/">City guides &amp; collections</HookLink>

            {!__APP__ && <HookLink href="/saved/">Saved meals ({saved.length})</HookLink>}
            <HookLink href="/been/">How many have you eaten at?</HookLink>
            <HookLink href="/play/">Play: what did he order?</HookLink>
            <TodayLink />
            <HookLink href="/stats/">{FACT_BY_KEY.get('burgers')!.n} burgers, 0 broccoli orders: see the numbers</HookLink>
            </div>
          </div>
        </div>
      </header>

      <section className={`filters${panel ? ' is-open' : ''}`} aria-label="Filters" ref={filtersRef}>
        <button type="button" className="filter-scrim" aria-hidden="true" tabIndex={-1} onClick={() => setPanel(false)} />
        <div className="filters-inner">
          <div className="filter-panel" id="filter-panel">
            <div className="filter-row filter-row-fields">
              <SearchField className="field-search-desktop" count={countLabel} value={f.q} onChange={(q) => set({ q })} countFor={countFor} />
              {/* Each pair keeps its seats on a phone. State stays put when the
                  country is not the US, so picking a country does not reshuffle
                  the grid. Place sits with Order, where Month used to be. */}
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
                  <Select label="Place" value={f.venue} onChange={(v) => set({ venue: v })} options={opts.venues} labels={cap} all="Any place" />
                  <label className="field field-order">
                    <span className="field-label">Order</span>
                    <select value={f.sort} onChange={(e) => {
                      const sort = e.target.value as Filters['sort']
                      // Empty days only make sense in date order.
                      set(sort === 'best' ? { sort, empty: false } : { sort })
                    }}>
                      <option value="best">Most iconic first</option>
                      <option value="old">Oldest first</option>
                      <option value="new">Newest first</option>
                    </select>
                  </label>
                </div>
              </div>
            </div>

            <details className="evidence">
              <summary>Evidence &amp; access {f.evidence.length ? '(' + f.evidence.length + ')' : ''}</summary>
              <div>{(Object.keys(evidence) as Evidence[]).map(k=><label key={k}>
                <input type="checkbox" checked={f.evidence.includes(k)} onChange={ev=>set({evidence:ev.target.checked ? [...f.evidence,k] : f.evidence.filter(x=>x!==k)})}/> {evidence[k]}
              </label>)}</div>
            </details>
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
                  <input type="checkbox" role="switch" checked={f.eat} onChange={(e) => f.saved ? set({ eat: e.target.checked }) : setF((old) => settle(prune({ ...old, eat: e.target.checked }), { eat: e.target.checked }))} />
                  <span><span className="tick-long">Only places you can eat at</span><span className="tick-short" aria-hidden="true">Can eat there</span></span>
                </label>
                <label className="tick">
                  <input type="checkbox" role="switch" checked={f.saved} onChange={(e) => set({ saved: e.target.checked })} />
                  Saved
                </label>
                {f.sort !== 'best' && (
                  <label className="tick">
                    <input type="checkbox" role="switch" checked={f.empty} onChange={(e) => set({ empty: e.target.checked })} />
                    <span><span className="tick-long">Days with no known meal</span><span className="tick-short" aria-hidden="true">Empty days</span></span>
                  </label>
                )}
              </div>
              <div className="view-tools">
                {filtered && (
                  <button type="button" className="reset reset-desktop" onClick={clearAll}>
                    Clear<span className="reset-word"> filters</span>
                  </button>
                )}
                {views}
                <button type="button" className="random" title="A random place you can still eat at" onClick={goRandom}>
                  <ShuffleIcon />
                  <span className="random-word">Random</span>
                </button>
              </div>
            </div>
          </div>

          {/* Phones: this is the bottom bar. Search and Filters live here,
              and the block above is not sticky, so the two do not each
              take a row of the screen. */}
          <div className="phone-dock" ref={dockRef}>
            {chips.length > 0 && (
              <div className="active-chips">
                {chips.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    className={`active-chip${c.meal ? ` chip-${c.meal}` : ''}`}
                    aria-label={`Remove ${c.label}`}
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
              <SearchField value={f.q} onChange={(q) => set({ q })} countFor={countFor} />
              <a className="dock-view" href={viewHref(route.page === 'map' ? 'grid' : 'map')} onClick={view(route.page === 'map' ? 'grid' : 'map')}>
                {route.page === 'map' ? <GridIcon /> : <PinIcon />}
                {route.page === 'map' ? 'Grid' : 'Map'}
              </a>
              <button type="button" className="random random-dock" onClick={goRandom}>
                <ShuffleIcon />
                Random
              </button>
              <button
                ref={toggleRef}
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
            </div>
          </div>
        </div>
      </section>

      {shown.length > 0 && (read.corrected || read.better) && (
        <p className="search-note" role="status">
          {read.corrected ? (
            <>
              Showing results for <strong>{read.corrected}</strong>. Nothing matches "{f.q.trim()}".
            </>
          ) : (
            <>
              Did you mean{' '}
              <button type="button" className="reset" onClick={() => set({ q: read.better! })}>
                {read.better}
              </button>
              ?
            </>
          )}
        </p>
      )}

      {route.page === 'map' ? (
        <Suspense fallback={<main className="map-wrap map-loading">Loading the map…</main>}>
          <MapView browse fitKey={JSON.stringify([f.country, f.state, f.city, f.saved])} meals={mapMeals} onOpen={openMeal} />
        </Suspense>
      ) : (
      <main className={explore || !shown.length ? 'grid' : 'grid grid-compact'}>
        {listing && !filtered && <HomeExtras/>}
        {listing && <Contribution expanded={shown.length === 0} />}
        {filtered && shown.length > 0 && (
          <p className="grid-count">
            {countLabel}
            {f.empty && `, and ${fmt(shown.length - mealsShown)} ${shown.length - mealsShown === 1 ? 'day' : 'days'} with no known meal`}
          </p>
        )}
        {gridSeen.current &&
          sections.map((s) => {
            const limit = more.key === listKey ? (more.limits[s.title] ?? s.first) : s.first
            const left = s.entries.length - limit
            return (
              <Fragment key={s.title}>
                {s.title && <h2 className="grid-head">{s.title}</h2>}
                {s.entries.slice(0, limit).map((e, i) => e.kind === 'run' ? (
                  <RunTile key={e.id} run={e} onOpen={() => setOpenRuns((old) => new Set(old).add(e.id))} />
                ) : (
                  <Tile
                    key={e.id}
                    eager={s === sections[0] && i < 10}
                    entry={e}
                    onOpen={() => {
                      listScroll.current = window.scrollY
                      if (e.kind === 'meal') openMeal(e.id)
                      else setOpen(e.id)
                    }}
                  />
                ))}
                {left > 0 && (
                  <div className="grid-more">
                    <button
                      type="button"
                      className="btn"
                      onClick={() =>
                        setMore((old) => ({
                          key: listKey,
                          limits: { ...(old.key === listKey ? old.limits : {}), [s.title]: s.title ? s.entries.length : limit + FLAT },
                        }))
                      }
                    >
                      {s.title ? `Show all ${fmt(s.entries.length)}` : `Show ${fmt(Math.min(FLAT, left))} more`}
                    </button>
                  </div>
                )}
              </Fragment>
            )
          })}
        {shown.length === 0 && (
          <div className="empty">
            <p>
              {f.saved && !saved.length ? 'Open a meal and tap Save to keep it here.' : f.q.trim() ? `Nothing matches "${f.q.trim()}".` : 'Nothing matches these filters.'}
              {suggestDays && ' Sort by oldest or newest first and tick "Days with no known meal" to see where he was on days without one.'}
            </p>
            {miss && <p className="empty-why">{miss.text}</p>}
            {hints.country != null && (
              <p>
                {hints.country === 1 ? '1 meal matches' : `${fmt(hints.country)} meals match`} in all countries.{' '}
                <button type="button" className="reset" onClick={() => set({ country: '', state: '', city: '' })}>
                  Show {hints.country === 1 ? 'that meal' : 'those meals'}
                </button>
              </p>
            )}
            {hints.eat != null && (
              <p>
                {hints.eat === 1 ? '1 meal matches' : `${fmt(hints.eat)} meals match`} with every place, not only ones
                you can eat at.{' '}
                <button type="button" className="reset" onClick={() => set({ eat: false })}>
                  Show {hints.eat === 1 ? 'that meal' : 'those meals'}
                </button>
              </p>
            )}
            {ideas.length > 0 && (
              <div className="empty-ideas">
                <p>{read.parts.length && !miss ? 'No one meal has all of that. Each on its own:' : 'Try one of these:'}</p>
                <div>
                  {ideas.map((q) => (
                    <button key={q} type="button" className="chip-idea" onClick={() => set({ q })}>
                      {cap(q)} <span>{fmt(countFor(q))}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {filtered && (
              <button type="button" className="reset" onClick={clearAll}>
                Clear filters
              </button>
            )}
          </div>
        )}
      </main>
      )}
      </div>

      <Footer />
      {TabBar && (
        <Suspense>
          <TabBar page={route.page} listHref={viewHref} />
        </Suspense>
      )}

      {openEntry && <Detail entry={openEntry} scrollY={listScroll.current} onClose={closeMeal} />}
    </>
  )
}

/** How many tiles a filtered list shows at a time. */
const FLAT = 48

/**
 * The front page, sorted into shelves. The site is a guide to eating where he
 * ate, so the places still open come first, one card each (Joe, 23 Dec). Every
 * meal is on exactly one shelf, except places the reader has been.
 */
function shelves(all: Entry[], been: ReadonlySet<string>) {
  const meals = all.filter((e): e is MealEntry => e.kind === 'meal')
  const formal = (e: MealEntry) => e.venueType === 'state dinner' || e.venueType === 'official'
  const eatery = (e: MealEntry) => e.venueType === 'restaurant' || e.venueType === 'bar' || e.venueType === 'food stand'
  const visited = new Map<string, MealEntry>()
  for (const e of meals) if (been.has(placeKey(e)) && !visited.has(placeKey(e))) visited.set(placeKey(e), e)
  // The meals arrive best first, so a place is shown by its best visit. The
  // one already pictured at the top of the page goes to the end.
  const open = new Map<string, MealEntry>()
  for (const e of meals) if (canEatAt(e) && !open.has(placeKey(e))) open.set(placeKey(e), e)
  const places = [...open.values()]
  const atTop = (e: MealEntry) => e === OPENER && Boolean(e.image)
  const rest = meals.filter((e) => !canEatAt(e) && !e.likely)
  const others = rest.filter((e) => !isPicked(e))
  return [
    { title: 'You can still eat here', entries: [...places.filter((e) => !atTop(e)), ...places.filter(atTop)], first: 24 },
    { title: `You've eaten at ${visited.size} of ${OPEN_PLACES}`, entries: [...visited.values()], first: 12 },
    { title: 'He went back for more', entries: meals.filter((e) => canEatAt(e) && open.get(placeKey(e)) !== e), first: 6 },
    { title: 'Other famous meals', entries: rest.filter(isPicked), first: 12 },
    { title: 'Other restaurants, bars and food stands', entries: others.filter(eatery), first: 12 },
    { title: 'State dinners and White House meals', entries: others.filter(formal), first: 6 },
    { title: 'Everywhere else', entries: others.filter((e) => !eatery(e) && !formal(e)), first: 6 },
    { title: 'Likely meals nobody reported', entries: meals.filter((e) => e.likely && !canEatAt(e)), first: 6 },
  ].filter((s) => s.entries.length > 0)
}

/** The first picture a visitor sees: the most famous meal of them all. */
const OPENER = MEAL_BY_ID.get('2016-05-23-bun-cha-huong-lien')!

function Opener() {
  if (!OPENER.image) return null
  return (
    <MealAnchor id={OPENER.id} className="opener">
      <img src={photoSrc(OPENER.image)} alt="Obama and Anthony Bourdain at a small steel table in a busy Hanoi noodle shop" fetchPriority="high" />
      <span className="opener-words">
        <span className="opener-title">Bún chả with Anthony Bourdain</span>
        <span>Hanoi, 23 May 2016. It cost about $6.</span>
      </span>
    </MealAnchor>
  )
}

function HookLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      className="hook-near"
      href={href}
      onClick={(ev) => {
        if (!isPlainClick(ev)) return
        ev.preventDefault()
        navigate(href)
        window.scrollTo(0, 0)
      }}
    >
      {children}
    </a>
  )
}

/** Today's meal. The date is the reader's, so it is filled in once the page is running. */
function TodayLink() {
  const [label, setLabel] = useState('On this day: what did he eat?')
  useEffect(() => {
    const { meal, exact } = birthdayMeal(todayKey())
    setLabel(exact ? `On this day in ${meal.date.slice(0, 4)}: ${plainVenue(meal)}` : `Closest to today: ${plainVenue(meal)}`)
  }, [])
  return <HookLink href="/today/">{label}</HookLink>
}

/** The name, on every page. It always leads to the front page. */
function Wordmark({ onHome }: { onHome: () => void }) {
  return (
    <a
      className="wordmark"
      href="/"
      onClick={(ev) => {
        if (!isPlainClick(ev)) return
        ev.preventDefault()
        onHome()
      }}
    >
      Obama <span>Eats</span>
    </a>
  )
}

function CompactMasthead({ onHome }: { onHome: () => void }) {
  return (
    <header className="masthead masthead-compact">
      <div className="masthead-inner">
        {__APP__ && <BackButton />}
        <Wordmark onHome={onHome} />
      </div>
    </header>
  )
}

/** The app has no browser around it, so it needs its own way back. Tabs have none. */
function BackButton() {
  if (/^\/(near|today|saved|more)\/?$/.test(window.location.pathname)) return null
  return (
    <button type="button" className="app-back" aria-label="Back" onClick={() => (window.history.length > 1 ? window.history.back() : navigate('/'))}>
      <svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true">
        <path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  )
}

function Footer() {
  return (
    <footer className="footer">
      <Appearance/>
      <p>
        A meal is listed only when a published source records it: press pool reports, the White House schedule,
        news coverage or official photographs. Each entry links to its sources. Obama Eats is an independent record and is not connected to Barack Obama or the Obama Foundation.
      </p>
      <p>
        Photos are credited on each meal's page. If one is yours and you would like it changed or taken down,{' '}
        email <a href={`mailto:${EMAIL}`}>{EMAIL}</a> and it will come down.
      </p>
      {!__APP__ && (
        <p>
          <a href="/privacy/">Privacy</a> · <a href="/support/">Support</a>
        </p>
      )}
    </footer>
  )
}

/** Clear any choice the dropdowns no longer offer, so the grid never goes blank for a hidden reason. */
/**
 * An empty day has no meal, no kind of place and nowhere to eat at, so those
 * choices and empty days give way to each other: the newest one wins, and a
 * ticked box is never a box that does nothing.
 */
function settle(f: Filters, patch: Partial<Filters>): Filters {
  if (patch.empty) return { ...f, evidence: [], saved: false, eat: false, meals: [], venue: '' }
  if (f.empty && (f.evidence.length || f.saved || f.eat || f.meals.length || f.venue)) return { ...f, empty: false }
  return f
}

function prune(f: Filters): Filters {
  // Drop choices one at a time, broadest first, until a meal is left.
  const order: Facet[] = ['venue', 'meals', 'city', 'state', 'year', 'country']
  let out = f
  for (const facet of order) {
    if (MEAL_ENTRIES.some((e) => passes(e, out))) break
    out = facet === 'meals' ? { ...out, meals: [] } : { ...out, [facet]: '' }
  }
  return out
}

type Facet = 'country' | 'state' | 'city' | 'year' | 'venue' | 'meals'

const MEAL_ENTRIES = ENTRIES.filter((e): e is MealEntry => e.kind === 'meal')

/** Whether a meal survives the filters, ignoring one of them when asked. */
function passes(e: MealEntry, f: Filters, skip?: Facet) {
  for (const k of f.evidence) {
    if (k === 'reported' && e.likely) return false
    if (k === 'order' && (foodTier(e) !== 2 || isMenu(e) || /table had|shared|served to|group ordered|not reported/i.test(e.ordered))) return false
    if (k === 'photo' && (!e.image || e.image.standIn || photoBadge(e.image))) return false
    if (k === 'open' && !canEatAt(e)) return false
    if (k === 'company' && !e.with.some(name=>/^[A-Z]\S+ .*[A-Z]/.test(name) && !/members|corps|caucus|leaders|families/i.test(name))) return false
  }
  if (f.saved && !f.savedIds?.has(e.id)) return false
  if (f.eat && !mayEatAt(e)) return false
  if (skip !== 'meals' && f.meals.length && !f.meals.includes(e.meal)) return false
  if (skip !== 'venue' && f.venue && e.venueType !== f.venue) return false
  if (skip !== 'country' && f.country && e.country !== f.country) return false
  if (skip !== 'state' && f.state && e.region !== f.state) return false
  if (skip !== 'city' && f.city && e.city !== f.city) return false
  if (skip !== 'year' && f.year && e.date.slice(0, 4) !== f.year) return false
  return matches(e, f.q)
}

/**
 * What each dropdown and chip offers: only values that would still leave a
 * meal, given every other filter (Joe, 15 Dec). Pick the UK and the years,
 * cities and kinds of place narrow to the UK's; pick 2016 and the countries
 * narrow to 2016's. The current choice always stays listed.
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
    // United States stays pinned first (Joe, 17 Dec). The rest stay A to Z.
    countries: countries.includes('United States')
      ? ['United States', ...countries.filter((c) => c !== 'United States')]
      : countries,
    states: list('state', (e) => e.region, f.state),
    cities: list('city', (e) => e.city, f.city),
    years: list('year', (e) => e.date.slice(0, 4), f.year),
    venues: list('venue', (e) => e.venueType, f.venue),
    mealTypes: MEAL_TYPES.filter((m) => f.meals.includes(m) || mealPool.some((e) => e.meal === m)),
  }
}

const rank = (e: Entry) => (e.kind === 'meal' ? storyScore(e) : -1)

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

type ActiveChip = { key: string; label: string; meal?: MealType; patch: Partial<Filters> }

/** Choices that differ from the starting view, so a phone can dismiss one of them. */
function activeChips(f: Filters): ActiveChip[] {
  const chips: ActiveChip[] = f.evidence.map(k=>({key:k,label:evidence[k],patch:{evidence:f.evidence.filter(x=>x!==k)}}))
  for (const m of MEAL_TYPES) {
    if (f.meals.includes(m)) chips.push({ key: m, label: MEAL_LABEL[m], meal: m, patch: { meals: f.meals.filter((x) => x !== m) } })
  }
  if (f.country) chips.push({ key: 'country', label: f.country, patch: { country: '', state: '', city: '' } })
  if (f.state) chips.push({ key: 'state', label: f.state, patch: { state: '', city: '' } })
  if (f.city) chips.push({ key: 'city', label: f.city, patch: { city: '' } })
  if (f.year) chips.push({ key: 'year', label: f.year, patch: { year: '' } })
  if (f.venue) chips.push({ key: 'venue', label: cap(f.venue), patch: { venue: '' } })
  if (f.sort !== 'best') chips.push({ key: 'sort', label: f.sort === 'new' ? 'Newest first' : 'Oldest first', patch: { sort: 'best', empty: false } })
  if (f.empty) chips.push({ key: 'empty', label: 'No known meal', patch: { empty: false } })
  if (f.saved) chips.push({ key: 'saved', label: 'Saved', patch: { saved: false } })
  if (f.eat) chips.push({ key: 'eat', label: 'Can eat there', patch: { eat: false } })
  return chips
}

/**
 * The empty-days switch only helps when it would actually list days.
 * A search that already matches nothing still has to match those days,
 * and days stay hidden while a meal, a kind of place, or "only places
 * you can eat at" is on.
 */
function daysWouldHelp(f: Filters): boolean {
  if (f.q.trim() || f.empty || f.meals.length || f.venue || f.saved || f.eat) return false
  return ENTRIES.some((e) => {
    if (e.kind !== 'day') return false
    if (f.country && e.country !== f.country) return false
    if (f.state && e.region !== f.state) return false
    if (f.city && e.city !== f.city) return false
    if (f.year && e.date.slice(0, 4) !== f.year) return false
    return true
  })
}

/**
 * A search that finds nothing, but would find meals if Country were all
 * countries, or if "Only places you can eat at" were off. The number is what
 * that one change would show, with the search kept.
 */
function widenHints(f: Filters): { country: number | null; eat: number | null } {
  const now = MEAL_ENTRIES.filter((e) => passes(e, f)).length
  if (now > 0 || !f.q.trim()) return { country: null, eat: null }
  const country = f.country ? MEAL_ENTRIES.filter((e) => passes(e, { ...f, country: '', state: '', city: '' })).length : 0
  const eat = f.eat ? MEAL_ENTRIES.filter((e) => passes(e, { ...f, eat: false })).length : 0
  return { country: country > 0 ? country : null, eat: eat > 0 ? eat : null }
}

const PHONE_QUERY = '(max-width: 640px)'

/** Desktop: the sticky filter bar's height, so keyboard focus can scroll clear of it. */
function useStickyFilters(filtersRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = filtersRef.current
    if (!el) return
    const root = document.documentElement
    const apply = () => root.style.setProperty('--filters-h', `${Math.ceil(el.getBoundingClientRect().height)}px`)
    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.style.removeProperty('--filters-h')
    }
  }, [filtersRef])
}

function sheetFocusable(root: ParentNode) {
  return [...root.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href]')].filter(
    (el) => !el.hasAttribute('disabled') && el.tabIndex !== -1 && el.offsetParent !== null,
  )
}

/**
 * On a phone the filters are a sheet. While it is open, the meals behind it
 * are not in the tab order, and Tab stays inside the sheet and the bar.
 */
function useFilterSheet(
  panel: boolean,
  sectionRef: RefObject<HTMLElement | null>,
  toggleRef: RefObject<HTMLButtonElement | null>,
) {
  useEffect(() => {
    const phone = window.matchMedia(PHONE_QUERY)
    const parts = [document.querySelector('.masthead'), document.querySelector('main'), document.querySelector('.footer')]
    const apply = () => {
      const trap = panel && phone.matches
      for (const el of parts) {
        if (!el) continue
        if (trap) el.setAttribute('inert', '')
        else el.removeAttribute('inert')
      }
    }
    apply()
    phone.addEventListener('change', apply)
    return () => {
      phone.removeEventListener('change', apply)
      for (const el of parts) el?.removeAttribute('inert')
    }
  }, [panel])

  useEffect(() => {
    if (!panel) return
    const phone = window.matchMedia(PHONE_QUERY)
    if (!phone.matches) return
    const section = sectionRef.current
    if (!section) return
    // The first control is Country. Focusing a select on a phone opens its
    // list, so the sheet itself takes focus and every control stays closed
    // until the reader opens one. The tab index is only while the sheet is open.
    section.tabIndex = -1
    section.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !phone.matches) return
      const items = sheetFocusable(section)
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      const sheetOrOutside = active === section || !section.contains(active)
      if (e.shiftKey && (active === first || sheetOrOutside)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (active === last || active === section)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      const toggle = toggleRef.current
      if (toggle && phone.matches && section.contains(document.activeElement)) toggle.focus()
      section.removeAttribute('tabindex')
    }
  }, [panel, sectionRef, toggleRef])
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
