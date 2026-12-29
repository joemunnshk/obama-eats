import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { addBeen, placeKey, useBeen } from '../lib/been'
import { addSaved } from '../app/saved'
import { canEatAt, MEALS_ONLY } from '../lib/data'
import { personal, remember } from '../lib/personal'
import { Share } from './Share'
import { Tile } from './Tile'
import { MEAL_BY_ID, type MealEntry } from '../lib/data'
import { mealPath, navigate } from '../lib/route'
import { BookmarkIcon } from '../app/icons'
import { toggleSaved, useSaved } from '../app/saved'
import { GuideLink } from './Guides'
import { BrowseLink } from './BrowseLink'

const Planner = lazy(()=>import('./Planner'))
const MapView = lazy(()=>import('./MapView'))
export function SaveButton({ meal }: { meal: MealEntry }) {
  const on = useSaved().includes(meal.id)
  return (
    <button type="button" className="btn save" aria-pressed={on} onClick={() => toggleSaved(meal.id)}>
      <BookmarkIcon filled={on} />
      {on ? 'Saved' : 'Save'}
    </button>
  )
}

export function UndoSave() {
  const [id, setId] = useState('')
  useEffect(() => {
    let timer: number
    const removed = (e: Event) => {
      setId((e as CustomEvent<string>).detail)
      clearTimeout(timer)
      timer = window.setTimeout(() => setId(''), 6500)
    }
    window.addEventListener('oe:removed', removed)
    return () => { clearTimeout(timer); window.removeEventListener('oe:removed', removed) }
  }, [])
  if (!id) return null
  return <div role="status" className="undo">Removed from Saved
    <button className="btn" onClick={() => { addSaved([id]); setId('') }}>Undo</button>
  </div>
}

export function MealNote({ meal }: { meal: MealEntry }) {
  const saved = useSaved()
  const key = placeKey(meal)
  const [note, setNote] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setNote(personal<Record<string,string>>('oe:notes', {})[key] ?? '')
    const recent = personal<string[]>('oe:recent', [])
    remember('oe:recent', [meal.id, ...recent.filter(id => id !== meal.id)].slice(0,12))
  }, [key, meal.id])
  if (!saved.includes(meal.id)) return null
  return <label className="meal-note-field">Private note for this place
    <textarea maxLength={1500} value={note} placeholder="What to try, who to bring…" onChange={e => {
      const value = e.target.value
      setNote(value)
      const notes = personal<Record<string,string>>('oe:notes', {})
      if (value) notes[key] = value
      else delete notes[key]
      setFailed(!remember('oe:notes', notes))
    }} />
    {failed && 'This device could not save the note.'}
  </label>
}

const resolve = (ids: readonly string[]) => ids.map(id => MEAL_BY_ID.get(id)).filter((m): m is MealEntry => !!m)
function Cards({ meals, recent = false }: { meals: MealEntry[]; recent?: boolean }) {
  return <div className={recent ? 'more-grid recent-grid' : 'more-grid saved-grid'}>{meals.map(m =>
    <Tile key={m.id} entry={m} onOpen={() => { navigate(mealPath(m.id)); window.scrollTo(0,0) }} />
  )}</div>
}

export function SavedPage() {
  const [map,setMap] = useState(false)
  const [mounted,setMounted] = useState(false)
  const [plan,setPlan] = useState(false)
  const ids = useSaved()
  const been = useBeen()
  const [recent, setRecent] = useState<string[]>([])
  const [shared, setShared] = useState<string[]>([])
  const [untried, setUntried] = useState(false)
  const [message, setMessage] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    setMounted(true)
    setRecent(personal<string[]>('oe:recent', []))
    const read = () => {
      const p = new URLSearchParams(location.hash.slice(1))
      setShared([...new Set(p.getAll('meal'))])
      setPlan(p.has('plan'))
    }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  const meals = resolve(ids)
  const visible = untried ? meals.filter(m => canEatAt(m) && !been.has(placeKey(m))) : meals
  const params = new URLSearchParams()
  visible.forEach(m => params.append('meal', m.id))

  async function restore(file: File) {
    try {
      if (file.size > 2000000) throw Error()
      const data = JSON.parse(await file.text())
      if (data.version !== 1 || !Array.isArray(data.saved) || !Array.isArray(data.been)) throw Error()
      const valid = new Set(MEALS_ONLY.map(placeKey))
      const meals = resolve(data.saved)
      const places = data.been.filter((k: string) => valid.has(k))
      addSaved(meals.map(m => m.id))
      addBeen(places)
      setMessage(`Merged ${meals.length} saved meals and ${places.length} visited places.`)
    } catch { setMessage('Choose a valid Obama Eats backup file.') }
  }

  async function backup() {
    const file = new File([JSON.stringify({version:1, saved:ids, been:[...been]})], 'obama-eats.json', {type:'application/json'})
    if (__APP__ && navigator.canShare?.({files:[file]})) {
      await navigator.share({files:[file]}).catch(() => setMessage('Export cancelled.'))
      return
    }
    const a = document.createElement('a')
    a.download = file.name
    a.href = URL.createObjectURL(file)
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10000)
  }

  if (shared.length) return <article className="meal-page guides">
    <h1 className="meal-title">Shared meals</h1>
    <p className="detail-lede">Save any meal to add it to your own list.</p>
    <button className="btn" onClick={() => { history.replaceState(history.state, '', '/saved/'); setShared([]) }}>My saved meals</button>
    {plan && <Suspense><Planner choices={resolve(shared)} initial={resolve(shared)}/></Suspense>}
    {resolve(shared).length ? <Cards meals={resolve(shared)} /> : <p>These meals are no longer available.</p>}
  </article>

  return <article className="meal-page guides">
    <h1 className="meal-title">Saved meals</h1>
    {!meals.length ? <p className="detail-lede">Nothing saved yet. Tap a bookmark to keep a meal on this device.</p> :
      <>
        <p className="detail-lede"><BrowseLink filters={{saved:'1'}} map>Show all saved meals on the map</BrowseLink></p>
        <div className="actions">
          <button className="btn" aria-pressed={untried} onClick={() => setUntried(!untried)}>Still to try</button>
          {!!visible.length && <Share label="Share this list" path={'/saved/#'+params} text="My Obama Eats picks" />}
        </div>
        <p className="near-note">Shared links include the meals shown here. Your notes and visit history stay private.</p>
        {visible.length ? <Cards meals={visible} /> : <p>No unvisited places marked open.</p>}
      </>}
    <div className="actions">
      <GuideLink path="/been/">Places visited ({been.size})</GuideLink>
      <button className="btn" onClick={()=>setMap(!map)}>{map ? 'Hide visited map' : 'Map my visits'}</button>
    </div>
    {map && <Suspense><MapView fitKey="visited" meals={MEALS_ONLY.filter(m=>been.has(placeKey(m)))} onOpen={id=>{navigate(mealPath(id));window.scrollTo(0,0)}}/></Suspense>}
    {mounted && <Suspense><Planner choices={meals}/></Suspense>}
    <details className="backup">
      <summary>Export or import your lists</summary>
      <p>Back up saved meals and visited places. Private notes stay on this device. Importing adds to your lists.</p>
      <div className="actions">
        <button className="btn" onClick={backup}>Export lists</button>
        <button className="btn" onClick={() => input.current?.click()}>Import lists</button>
        <input hidden ref={input} type="file" accept=".json,application/json" onChange={e => {
          const file = e.target.files?.[0]
          if (file) void restore(file)
          e.target.value = ''
        }} />
      </div>
      <p role="status">{message}</p>
    </details>
    {!!recent.length && <>
      <h2>Recently viewed</h2>
      <button className="reset" onClick={() => { remember('oe:recent', []); setRecent([]) }}>Clear history</button>
      <Cards recent meals={resolve(recent)} />
    </>}
  </article>
}
