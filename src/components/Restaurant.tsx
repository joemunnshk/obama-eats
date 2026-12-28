import { restaurantClick } from '../lib/events'
import { useEffect, useState } from 'react'
import { access, ACCESS_LABEL, canEatAt, photoAlt, photoCaption, photoSrc, placeLine, shortDate, type MealEntry } from '../lib/data'
import { placeKey, useBeen } from '../lib/been'
import { visits } from '../lib/visits'
import { mapsUrl } from '../lib/location'
import { restaurants, type Restaurant } from '../lib/restaurants'
import { distance, spotFor } from '../lib/geo'
import { GuideLink } from './Guides'
import { SaveButton, MealNote } from './Saved'
import { BeenButton, Dish } from './MealPage'
import { MealAnchor } from './MealAnchor'
import { Share } from './Share'

function VisitPhoto({ meal }: { meal: MealEntry }) {
  const key = placeKey(meal)
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  async function store(mode: 'read'|'delete'|'write', file?: File) {
    const request = indexedDB.open('oe-photos',1)
    request.onupgradeneeded = () => request.result.createObjectStore('visits')
    request.onerror = () => setError('Private photo storage is unavailable.')
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('visits',mode === 'read' ? 'readonly' : 'readwrite')
      const table = tx.objectStore('visits')
      const op = mode === 'read' ? table.get(key) : file ? table.put(file,key) : table.delete(key)
      tx.oncomplete = () => {
        const blob = mode === 'read' ? op.result : file
        setUrl(blob ? URL.createObjectURL(blob) : '')
        setError('')
        db.close()
      }
      tx.onabort = () => { db.close(); setError('Could not store the photo on this device.') }
    }
  }
  useEffect(() => { void store('read') }, [key])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  return <section className="visit-photo"><h2>Your visit photo</h2>
    <p>Private to this device. Clearing site data removes it.</p>
    {url && <><img src={url} alt="Your visit" /><button className="reset" onClick={() => store('delete')}>Remove photo</button></>}
    <input type="file" aria-label="Choose a visit photo" accept="image/*" onChange={e => {
      const file = e.target.files?.[0]
      if (!file) return
      if (!file.type.startsWith('image/') || file.size > 15000000) return setError('Choose an image smaller than 15 MB.')
      void store('write',file)
    }} /><p role="status">{error}</p>
  </section>
}

export default function RestaurantPage({ page }: { page: Restaurant }) {
  const m = page.meals.find(canEatAt) ?? page.meals[0]
  const visit = visits[placeKey(m)]
  const been = useBeen()
  const point = spotFor(m)
  const nearby = point?.precise ? [...restaurants.values()].flatMap(r => {
    const stop = r.meals.find(canEatAt)
    if (!stop || r === page || !spotFor(stop)?.precise) return []
    const km = distance(point,spotFor(stop))
    return km <= 50 ? [{r,km}] : []
  }).sort((a,b)=>a.km-b.km).slice(0,5) : []
  const photos = [...new Map(page.meals.flatMap(x => x.image ? [[photoSrc(x.image),x] as const] : [])).values()]
  return <article className="meal-page guides">
    <p className="detail-kicker">{placeLine(m)}</p><h1 className="meal-title">{m.venue}</h1>
    <p className="detail-lede">{ACCESS_LABEL[access(m)]} · {page.meals.length} {page.meals.length === 1 ? 'visit' : 'visits'}</p>
    <p>{m.openNote}</p>
    {visit && <p>{visit.address} · <a onClick={() => restaurantClick(m, 'website')} href={visit.url} target="_blank" rel="noreferrer">Website, hours{!visit.walkIn && ' & reservations'}</a></p>}
    <div className="actions">
      {canEatAt(m) && <><a onClick={() => restaurantClick(m, 'directions')} href={mapsUrl(m,true)} className="btn btn-main" target="_blank" rel="noreferrer">Directions</a><BeenButton meal={m}/></>}
      <SaveButton meal={m}/><Share path={page.path} text={page.title}/>
    </div>
    <MealNote meal={m}/>
    {been.has(placeKey(m)) && <VisitPhoto meal={m}/>}
    {photos.length > 0 && <div className="gallery">{photos.map(x => <figure key={x.id}>
      <img src={photoSrc(x.image!)} loading="lazy" alt={photoAlt(x,placeLine(x))}/>
      <figcaption>{photoCaption(x.image!)} <MealAnchor id={x.id}>{x.image!.credit}</MealAnchor></figcaption>
    </figure>)}</div>}
    <h2>Visit history</h2>
    {page.meals.map(x => <section className="visit-row" key={x.id}>
      <MealAnchor id={x.id}>{shortDate(x.date)} · {x.likely ? 'Likely ' : ''}{x.meal}</MealAnchor>
      {x.ordered ? <Dish meal={x}/> : <p>Order not reported.</p>}
      {x.with.length > 0 && <p>With {x.with.join(', ')}</p>}
    </section>)}
    {nearby.length > 0 && <><h2>Nearby stops</h2>{nearby.map(({r,km}) => <p key={r.path}><GuideLink path={r.path}>{r.title}</GuideLink> · {km.toFixed(1)} km straight line</p>)}</>}
  </article>
}
