import { useCallback, useEffect, useState } from 'react'
import PLACES from '../data/places.json'
import { canEatAt, MEALS_ONLY, placeLine, storyScore, type MealEntry } from '../lib/data'
import { MealLink } from './MealPage'
import { Share } from './Share'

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
  const unit = miles ? (n >= 0.95 && n < 1.05 ? 'mile' : 'miles') : 'km'
  const shown = n < 10 ? n.toFixed(1).replace(/\.0$/, '') : Math.round(n).toLocaleString('en-GB')
  return `${precise ? '' : 'About '}${shown} ${unit} away`
}

/** Finds the closest places he ate that are still open. The position never leaves the browser. */
export default function NearPage() {
  const [found, setFound] = useState<Found[] | null>(null)
  const [state, setState] = useState<'asking' | 'done' | 'failed'>('asking')

  const ask = useCallback(() => {
    setState('asking')
    if (!navigator.geolocation) return setState('failed')
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setFound(nearest({ lat: p.coords.latitude, lng: p.coords.longitude }))
        setState('done')
      },
      () => setState('failed'),
      { timeout: 15000, maximumAge: 600000 },
    )
  }, [])
  useEffect(ask, [ask])

  return (
    <article className="meal-page">
      <h1 className="meal-title">{found ? `Your nearest Obama meal: ${found[0].meal.venue}` : 'Your nearest Obama meal'}</h1>
      {state === 'asking' && <p className="near-say">Your browser will ask to use your location. It stays on your device.</p>}
      {state === 'failed' && (
        <div className="near-say">
          <p>Your location did not come through, so there is nothing to measure from.</p>
          <div className="actions">
            <button type="button" className="btn btn-main" onClick={ask}>
              Try again
            </button>
            <a className="btn" href="/map/">
              Open the map instead
            </a>
          </div>
        </div>
      )}
      {found && (
        <>
          <p className="near-say">
            {far(found[0])}, in {placeLine(found[0].meal)}. Every place here is still open.
          </p>
          <ol className="near-list">
            {found.map((x) => (
              <li key={x.meal.id}>
                <p className="near-far">{far(x)}</p>
                <MealLink meal={x.meal} dish />
              </li>
            ))}
          </ol>
          <Share label="Send to a friend" text="Find the nearest place to you where Obama ate, and you still can:" path="/near/" />
        </>
      )}
    </article>
  )
}
