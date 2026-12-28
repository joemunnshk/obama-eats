import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { GUIDES, type Guide } from '../lib/guides'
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
export function GuideLink({ path, children }: { path: string; children: ReactNode }) {
  return <a href={path} onClick={ev => {
    if (!isPlainClick(ev)) return
    ev.preventDefault()
    go(path)
  }}>{children}</a>
}
export function Guides({ guide }: { guide?: Guide }) {
  const been = useBeen()
  const [mounted,setMounted] = useState(false)
  useEffect(()=>setMounted(true),[])
  const [planning,setPlanning] = useState(false)
  const [limit, setLimit] = useState(24)
  if (!guide) return (
    <article className="meal-page guides">
      <h1 className="meal-title">City guides & collections</h1>
      {['City guides', 'Collections', 'International trips', 'Regional guides'].map((title, i) => (
        <section key={title}>
          <h2>{title}</h2>
          <div className="guide-index">
            {GUIDES.filter(g => (g.city ? 0 : g.trip ? 2 : g.region ? 3 : 1) === i).map(g =>
              <GuideLink key={g.path} path={g.path}><strong>{g.city || g.title}</strong><span>{g.meals.length} {g.city || g.region ? 'places' : g.meals.length === 1 ? 'meal' : 'meals'}</span></GuideLink>)}
          </div>
        </section>
      ))}
    </article>
  )
  const { city, meals, title, path } = guide
  const tours: Record<string, string[]> = {
    'Washington, DC': ['The Coupe', '1789 Restaurant', 'Thomas Sweet'],
    'New York': ['Red Rooster Harlem', 'Daniel', 'Il Mulino'],
    Chicago: ['Valois', 'Piccolo Sogno', 'Chicago Cut Steakhouse'],
    'Bar Harbor': ["Stewman's Downtown", 'Havana', 'Mount Desert Island Ice Cream'],
  }
  const route = tours[city ?? ''] ?? []
  const tour = route.length && route.every(name => meals.some(m => m.venue === name)) ? meals.filter(m => route.includes(m.venue)).sort((a,b) => route.indexOf(a.venue)-route.indexOf(b.venue)) : meals.slice(0,3)
  const visits = meals.filter(m => been.has(placeKey(m))).length
  return (
    <article className="meal-page guides">
      <GuideLink path="/guides/">← All guides & collections</GuideLink>
      <h1 className="meal-title">{title}</h1>
      <p className="detail-lede">{guide.intro}</p>
      {(city || guide.region) && <button className="btn btn-main" onClick={()=>setPlanning(!planning)}>{planning ? 'Close planner' : 'Plan my day'}</button>}
      {planning && <Suspense fallback={<p>Loading…</p>}><Planner title={city || title} choices={meals} initial={tour}/></Suspense>}
      {city && <>
        <p className="progress-line">{visits} of {meals.length} visited</p>
        <progress aria-label="Places visited" max={meals.length} value={visits} />
        <h2>A three-stop food tour</h2>
        <ol className="tour">{tour.map(m => <li key={m.id}>
          <MealAnchor id={m.id}>{m.venue}</MealAnchor>
          <p>{m.ordered || 'Order not reported'}</p>
          <a href={mapsUrl(m,true)} target="_blank" rel="noreferrer">Directions</a>
        </li>)}</ol>

        <h2>All stops in {city}</h2>
      </>}
      {mounted && (city || guide.region) && <Suspense fallback={<p>Loading map…</p>}><MapView fitKey={path} meals={meals} onOpen={id => go(mealPath(id))} /></Suspense>}
      <div className="more-grid">{meals.slice(0,limit).map(m => <Tile key={m.id} entry={m} onOpen={() => go(mealPath(m.id))} />)}</div>
      <div className="actions">
        {limit < meals.length && <button className="btn" onClick={() => setLimit(limit+24)}>Show more</button>}
        <Share text={title} path={path} />
      </div>
    </article>
  )
}
