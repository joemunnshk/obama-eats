import { restaurantClick } from '../lib/events'
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { canEatAt } from '../lib/data'
import { DIRECTORY, type Guide } from '../lib/guides'
import { placeKey, useBeen } from '../lib/been'
import { isPlainClick, mealPath, navigate } from '../lib/route'
import { mapsUrl } from '../lib/location'
import { MealAnchor } from './MealAnchor'
import { Tile } from './Tile'
import { Share } from './Share'

const Planner = lazy(()=>import('./Planner'))
const MapView = lazy(() => import('./MapView'))
function go(path: string) {
  navigate(path)
  window.scrollTo(0,0)
}
export function GuideLink({ path, current, children }: { path: string; current?: boolean; children: ReactNode }) {
  return <a href={path} aria-current={current ? 'page' : undefined} onClick={ev => {
    if (!isPlainClick(ev)) return
    ev.preventDefault()
    go(path)
  }}>{children}</a>
}
const ranked = [...DIRECTORY].sort((a, b) => b.meals.length - a.meals.length)
const sections = [
  { title: 'Around the world', guides: ranked.filter(g => g.world) },
  { title: 'City guides', guides: ranked.filter(g => g.city) },
  { title: 'US states', guides: ranked.filter(g => g.region) },
  { title: 'Collections', guides: ranked.filter(g => !g.city && !g.trip && !g.region && !g.world) },
  { title: 'International trips', guides: ranked.filter(g => g.trip) },
].filter(section => section.guides.length)

export function Guides({ guide }: { guide?: Guide }) {
  const been = useBeen()
  const [mounted,setMounted] = useState(false)
  useEffect(()=>setMounted(true),[])
  const [planning,setPlanning] = useState(false)
  const [limit, setLimit] = useState(24)
  const [country, setCountry] = useState('')
  const [cityFilter, setCityFilter] = useState('')
  const [openOnly, setOpenOnly] = useState(false)
  if (!guide) return (
    <article className="meal-page guides">
      <h1 className="meal-title">Guides & collections</h1>
      {sections.map(({title, guides}) => (
        <section key={title}>
          <h2>{title}</h2>
          <div className="guide-index">
            {guides.map(g =>
              <GuideLink key={g.path} path={g.path}><strong>{g.city || g.title}</strong><span>{g.meals.length.toLocaleString('en-GB')} {g.city || g.region ? 'places' : 'meals'}</span></GuideLink>)}
          </div>
        </section>
      ))}
    </article>
  )
  const { city, meals, title, path } = guide
  const countries = guide.world ? [...new Set(meals.map(m => m.country))].sort() : []
  const inCountry = country ? meals.filter(m => m.country === country) : meals
  const cities = guide.world ? [...new Set(inCountry.map(m => m.city).filter(Boolean))].sort() : []
  const results = guide.world ? inCountry.filter(m => (!cityFilter || m.city === cityFilter) && (!openOnly || canEatAt(m))) : meals
  const tours: Record<string, string[]> = {
    'Washington, DC': ['The Coupe', '1789 Restaurant', 'Thomas Sweet'],
    'New York': ['Red Rooster Harlem', 'Daniel', 'Il Mulino'],
    Chicago: ['Valois', 'Piccolo Sogno', 'Chicago Cut Steakhouse'],
  }
  const route = tours[city ?? ''] ?? []
  const tour = route.length && route.every(name => meals.some(m => m.venue === name)) ? meals.filter(m => route.includes(m.venue)).sort((a,b) => route.indexOf(a.venue)-route.indexOf(b.venue)) : meals.slice(0,3)
  const visits = meals.filter(m => been.has(placeKey(m))).length
  return (
    <article className="meal-page guides">
      <GuideLink path="/guides/">← All guides & collections</GuideLink>
      <h1 className="meal-title">{title}</h1>
      <p className="detail-lede">{guide.intro}</p>
      {guide.world && <>
        <div className="world-filters">
          {countries.length > 1 && <label>Country
            <select value={country} onChange={e => { setCountry(e.target.value); setCityFilter(''); setLimit(24) }}>
              <option value="">All countries</option>
              {countries.map(c => <option key={c}>{c}</option>)}
            </select>
          </label>}
          <label>City
            <select value={cityFilter} onChange={e => { setCityFilter(e.target.value); setLimit(24) }}>
              <option value="">All cities</option>
              {cities.map(c => <option key={c}>{c}</option>)}
            </select>
          </label>
          {meals.some(canEatAt) && <label className="tick"><input type="checkbox" checked={openOnly} onChange={e => { setOpenOnly(e.target.checked); setLimit(24) }} />Only places still open</label>}
        </div>
        <p role="status">{results.length ? results.length.toLocaleString('en-GB') + (results.length === 1 ? ' meal' : ' meals') : 'No confirmed open places here. Turn off the open places filter to see all meals.'}</p>
      </>}
      {(city || guide.region) && <button className="btn btn-main" onClick={()=>setPlanning(!planning)}>{planning ? 'Close planner' : 'Plan my day'}</button>}
      {planning && <Suspense fallback={<p>Loading…</p>}><Planner title={city || title} choices={meals} initial={tour}/></Suspense>}
      {city && <>
        <p className="progress-line">{visits} of {meals.length} visited</p>
        <progress aria-label="Places visited" max={meals.length} value={visits} />
        <h2>A three-stop food tour</h2>
        <ol className="tour">{tour.map(m => <li key={m.id}>
          <MealAnchor id={m.id}>{m.venue}</MealAnchor>
          <p>{m.ordered || 'Order not reported'}</p>
          <a onClick={() => restaurantClick(m, 'directions')} href={mapsUrl(m,true)} target="_blank" rel="noreferrer">Directions</a>
        </li>)}</ol>

        <h2>All stops in {city}</h2>
      </>}
      {mounted && (city || guide.region) && <Suspense fallback={<p>Loading map…</p>}><MapView fitKey={path} meals={meals} onOpen={id => go(mealPath(id))} /></Suspense>}
      <div className="more-grid">{results.slice(0,limit).map(m => <Tile key={m.id} entry={m} onOpen={() => go(mealPath(m.id))} />)}</div>
      <div className="actions">
        {limit < results.length && <button className="btn" onClick={() => setLimit(limit+24)}>Show more</button>}
        <Share text={title} path={path} />
      </div>
    </article>
  )
}
