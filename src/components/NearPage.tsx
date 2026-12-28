import { restaurantClick } from '../lib/events'
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import CENTRES from '../data/centres.json'
import { distance, spotFor, type Point } from '../lib/geo'
import { restaurantFor } from '../lib/restaurants'
import { GuideLink } from './Guides'
import { canEatAt, MEALS_ONLY, placeLine, storyScore, type MealEntry } from '../lib/data'
import { MealLink } from './MealPage'
import { Share } from './Share'
import { locate, mapsUrl } from '../lib/location'
import { mealPath, navigate } from '../lib/route'

const MapView = lazy(() => import('./MapView'))

type Found = { meal: MealEntry; km: number; precise: boolean }

/** The closest places still trading, one entry each, with the best meal there. */
function nearest(here: { lat: number; lng: number }): Found[] {
  const best = new Map<string, Found>()
  for (const meal of MEALS_ONLY) {
    if (!canEatAt(meal)) continue
    const key = `${meal.venue}|${meal.city}|${meal.region}|${meal.country}`
    const spot = spotFor(meal)
    if (!spot) continue
    const had = best.get(key)
    if (!had || storyScore(meal) > storyScore(had.meal)) best.set(key, { meal, km: distance(here, spot), precise: spot.precise })
  }
  return [...best.values()].sort((a, b) => a.km - b.km)
}

/** Miles for English readers in the US and UK, kilometres elsewhere. */
function far({ km, precise }: Found) {
  const miles = /-(US|GB)$/.test(navigator.language)
  const n = miles ? km / 1.609344 : km
  if (n < (precise ? 0.1 : 1)) return miles ? 'Less than a mile away' : 'Less than 1 km away'
  const unit = miles ? (n >= 0.95 && n < 1.05 ? 'mile' : 'miles') : 'km'
  const shown = n < 10 ? n.toFixed(1).replace(/\.0$/, '') : Math.round(n).toLocaleString('en-GB')
  return `${precise ? '' : 'About '}${shown} ${unit} away`
}

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** A city he ate in is found locally, so it works offline and nothing is sent. */
function knownCity(q: string) {
  const term = plain(q)
  if (!term) return null
  const want = ['dc', 'd c', 'washington d c', 'washington dc'].includes(term) ? 'washington district of columbia' : term
  for (const m of MEALS_ONLY) {
    const spot = (CENTRES as Record<string,Point>)[[m.city,m.region,m.country].join('|')]
    if (!spot || !m.city) continue
    if ([m.city, `${m.city} ${m.region}`, `${m.city} ${m.country}`].some((x) => plain(x) === want)) return { lat: spot.lat, lng: spot.lng, name: placeLine(m) }
  }
  return null
}

/** OpenStreetMap's own search: one lookup per press, never while typing, as its rules ask. */
async function lookUp(q: string) {
  let search: string | null = 'https://nominatim.openstreetmap.org/search'
  const known = knownCity(q)
  if (known) return known
  if (__APP__) {
    search = (await (await import('../app/services')).services()).search.url
    if (!search) throw new Error('switched off')
  }
  const url = new URL(search)
  url.search = new URLSearchParams({ q, format: 'jsonv2', limit: '1', 'accept-language': 'en' }).toString()
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) })
  if (!res.ok) throw new Error(String(res.status))
  const [hit] = (await res.json()) as { lat: string; lon: string; display_name: string }[]
  return hit ? { lat: Number(hit.lat), lng: Number(hit.lon), name: hit.display_name } : null
}

/**
 * Finds the closest places he ate that are still open, from the browser's
 * position or a typed place. Only unknown searches go to OpenStreetMap.
 */
let recent: { found: Found[]; typed: string; from: string; showMap: boolean; radius: number } | undefined

export default function NearPage() {
  const [found, setFound] = useState<Found[] | null>(recent?.found ?? null)
  const [radius, setRadius] = useState(recent?.radius ?? 50)
  const miles = typeof navigator !== 'undefined' && /-(US|GB)$/.test(navigator.language)
  const results = found?.filter(x=>!radius || x.km <= radius*(miles ? 1.609344 : 1)).slice(0,12) ?? []
  const [state, setState] = useState<'idle' | 'asking' | 'done' | 'failed' | 'refused'>(recent ? 'done' : 'idle')
  const [showMap, setShowMap] = useState(recent?.showMap ?? false)
  const [typed, setTyped] = useState(recent?.typed ?? '')
  const [from, setFrom] = useState(recent?.from ?? '')
  const [looking, setLooking] = useState(false)
  const [problem, setProblem] = useState('')
  // The latest request wins, so a slow answer never replaces a newer one.
  const turn = useRef(0)

  const ask = useCallback(() => {
    const mine = ++turn.current
    setState('asking')
    setLooking(false)
    setProblem('')
    void locate().then((at) => {
      if (mine !== turn.current) return
      if (typeof at === 'string') {
        setState(at)
        setProblem(at === 'refused' ? 'Location is off. Type a place instead.' : 'Could not find your location. Try a city or postcode.')
        return
      }
      setFrom('')
      setFound(nearest(at))
      setState('done')
    })
  }, [])
  useEffect(() => {
    if (found) recent = { found, typed, from, showMap, radius }
  }, [found, typed, from, showMap, radius])
  useEffect(() => {
    if (!__APP__ || recent) return
    // In the app, say why before iOS asks. Once allowed, go straight to it.
    void import('../app/location').then(async ({ alreadyAllowed }) => {
      if ((await alreadyAllowed()) && turn.current === 0) ask()
    })
  }, [ask])

  const search = async (ev: FormEvent) => {
    ev.preventDefault()
    const q = typed.trim()
    if (!q) return
    const mine = ++turn.current
    if (state === 'asking') setState('idle')
    setLooking(true)
    setProblem('')
    try {
      const hit = await lookUp(q)
      if (mine !== turn.current) return
      if (hit) {
        setFound(nearest(hit))
        setFrom(hit.name)
        setState('done')
      } else setProblem(`No place called "${q}" was found. Try a town and country, or a postcode.`)
    } catch {
      if (mine === turn.current)
        setProblem(
          !navigator.onLine
            ? 'You are offline. A city he ate in still works, such as Chicago, Honolulu or London.'
            : 'The place search did not answer. Try again in a moment.',
        )
    }
    if (mine === turn.current) setLooking(false)
  }

  return (
    <article className="meal-page">
      <h1 className="meal-title">{results.length ? `Your nearest Obama meal: ${results[0].meal.venue}` : 'Your nearest Obama meal'}</h1>
      <form className="near-form" onSubmit={search}>
        <label htmlFor="near-place">
          {found
            ? 'Somewhere else?'
            : __APP__ && state === 'refused'
              ? 'Location is off for Obama Eats. Type a place instead, or turn it on in Settings, under Privacy & Security, then Location Services.'
            : __APP__ && state === 'idle'
              ? 'Use your location to find the closest places where he ate and you still can. It stays on your iPhone.'
            : state === 'asking'
              ? 'Finding where you are…'
            : state === 'failed'
              ? 'Your location did not come through. Type where you are instead.'
              : 'Use your location to find nearby places where you can still eat, or type a place.'}
        </label>
        <div className="near-row">
          <input
            id="near-place"
            value={typed}
            onChange={(ev) => setTyped(ev.target.value)}
            placeholder="Town, city or postcode"
            autoComplete="postal-code"
            enterKeyHint="search"
          />
          <button type="submit" className={__APP__ && state === 'idle' ? 'btn' : 'btn btn-main'} disabled={looking}>
            {looking ? 'Looking…' : 'Find'}
          </button>
          {(state === 'failed' || from || state === 'idle' || state === 'refused') && (
            <button type="button" className={__APP__ && state === 'idle' ? 'btn btn-main' : 'btn'} onClick={ask} disabled={state === 'asking'}>
              Use my location
            </button>
          )}
        </div>
        <p className="near-note" role="status">
          {problem || 'Your device location stays on your device. Known cities are found locally. Other searches go to OpenStreetMap.'}
        </p>
      </form>
      {found && (
        <>
          <label>Distance <select value={radius} onChange={e=>setRadius(Number(e.target.value))}>
            {[2,5,10,25,50,100,0].map(n=><option key={n} value={n}>{n ? 'Within '+n+(miles ? ' miles' : ' km') : 'Any distance'}</option>)}
          </select></label>
          {!results.length ? <p className="near-say" role="status">No confirmed stops within {radius} {miles ? 'miles' : 'km'}{from && ' of '+from}. The closest is {far(found[0])}.
            <button className="btn" onClick={()=>setRadius(0)}>Show closest places anyway</button></p> : <>
          <p className="near-say">
            {far(found[0])}, in {placeLine(found[0].meal)}. Straight-line distances to places marked open.
            {from && <span className="near-from">Measured from {from}</span>}
          </p>
          <button className="btn near-map-toggle" aria-expanded={showMap} onClick={() => setShowMap(!showMap)}>
            {showMap ? 'Hide map' : 'Show on map'}
          </button>
          {showMap && (
            <Suspense fallback={<p>Loading the map…</p>}>
              <MapView meals={results.map((x) => x.meal)} fitKey={results.map((x) => x.meal.id).join(',')} onOpen={(id) => {
                navigate(mealPath(id))
                window.scrollTo(0, 0)
              }} />
            </Suspense>
          )}
          <ol className="near-list">
            {results.map((x) => (
              <li key={x.meal.id}>
                <p className="near-far">{far(x)}</p>
                <MealLink meal={x.meal} dish />
                <GuideLink path={restaurantFor(x.meal)!.path}>Restaurant details</GuideLink>
                <a onClick={() => restaurantClick(x.meal, 'directions')} href={mapsUrl(x.meal, true)} target="_blank" rel="noreferrer" aria-label={`Directions to ${x.meal.venue}`}>Directions</a>
              </li>
            ))}
          </ol>
          </>}
          <Share label="Send to a friend" text="Find the nearest place to you where Obama ate, and you still can:" path="/near/" />
        </>
      )}
    </article>
  )
}
