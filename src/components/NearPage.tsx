import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import PLACES from '../data/places.json'
import { canEatAt, MEALS_ONLY, placeLine, storyScore, type MealEntry } from '../lib/data'
import { MealLink } from './MealPage'
import { Share } from './Share'
import { locate, mapsUrl } from '../lib/location'
import { mealPath, navigate } from '../lib/route'

const MapView = lazy(() => import('./MapView'))

type Spot = { lat: number; lng: number; precise: boolean }
type Found = { meal: MealEntry; km: number; precise: boolean }

const places = PLACES as Record<string, Spot>
const rad = (d: number) => (d * Math.PI) / 180

function distance(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

/** The closest places still trading, one entry each, with the best meal there. */
function nearest(here: { lat: number; lng: number }): Found[] {
  const best = new Map<string, Found>()
  for (const meal of MEALS_ONLY) {
    if (!canEatAt(meal)) continue
    const key = `${meal.venue}|${meal.city}|${meal.region}|${meal.country}`
    const spot = places[key]
    if (!spot) continue
    const had = best.get(key)
    if (!had || storyScore(meal) > storyScore(had.meal)) best.set(key, { meal, km: distance(here, spot), precise: spot.precise })
  }
  return [...best.values()].sort((a, b) => a.km - b.km).slice(0, 12)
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
    const spot = places[`${m.venue}|${m.city}|${m.region}|${m.country}`]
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
let recent: { found: Found[]; typed: string; from: string; showMap: boolean } | undefined

export default function NearPage() {
  const [found, setFound] = useState<Found[] | null>(recent?.found ?? null)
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
    if (found) recent = { found, typed, from, showMap }
  }, [found, typed, from, showMap])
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
      <h1 className="meal-title">{found ? `Your nearest Obama meal: ${found[0].meal.venue}` : 'Your nearest Obama meal'}</h1>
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
          <p className="near-say">
            {far(found[0])}, in {placeLine(found[0].meal)}. Every place here is still open.
            {from && <span className="near-from">Measured from {from}</span>}
          </p>
          <button className="btn near-map-toggle" aria-expanded={showMap} onClick={() => setShowMap(!showMap)}>
            {showMap ? 'Hide map' : 'Show on map'}
          </button>
          {showMap && (
            <Suspense fallback={<p>Loading the map…</p>}>
              <MapView meals={found.map((x) => x.meal)} fitKey={found.map((x) => x.meal.id).join(',')} onOpen={(id) => {
                navigate(mealPath(id))
                window.scrollTo(0, 0)
              }} />
            </Suspense>
          )}
          <ol className="near-list">
            {found.map((x) => (
              <li key={x.meal.id}>
                <p className="near-far">{far(x)}</p>
                <MealLink meal={x.meal} dish />
                <a href={mapsUrl(x.meal, true)} target="_blank" rel="noreferrer" aria-label={`Directions to ${x.meal.venue}`}>Directions</a>
              </li>
            ))}
          </ol>
          <Share label="Send to a friend" text="Find the nearest place to you where Obama ate, and you still can:" path="/near/" />
        </>
      )}
    </article>
  )
}
