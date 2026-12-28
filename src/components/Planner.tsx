import { restaurantClick } from '../lib/events'
import { useEffect, useState } from 'react'
import { MEAL_BY_ID, placeLine, type MealEntry } from '../lib/data'
import { remember, personal } from '../lib/personal'
import { mapsUrl } from '../lib/location'
import { distance, spotFor } from '../lib/geo'
import { restaurantFor } from '../lib/restaurants'
import { Share } from './Share'
import { GuideLink } from './Guides'
import { SITE } from '../lib/site'

type Plan = { name: string; ids: string[] }
const key = 'oe:plans'
const slot = (i:number) => ['Morning','Afternoon','Evening'][i] ?? 'Stop '+(i+1)
function leg(a:MealEntry,b:MealEntry) {
  const start = spotFor(a), end = spotFor(b)
  if (!start?.precise || !end?.precise) return 'Check route in Maps'
  const km = distance(start,end)
  return km.toFixed(1)+' km straight line · '+(km > 5 ? 'Check transport' : 'Allow ~'+Math.max(1,Math.ceil(km*16))+' min on foot')
}
function route(a:MealEntry,b:MealEntry) {
  const address = (m:MealEntry) => encodeURIComponent(m.venue+', '+placeLine(m))
  return __APP__ ? 'https://maps.apple.com/?dirflg=w&saddr='+address(a)+'&daddr='+address(b)
    : 'https://www.google.com/maps/dir/?api=1&travelmode=walking&origin='+address(a)+'&destination='+address(b)
}

export default function Planner({ choices, initial = [], title = '' }: { choices: MealEntry[]; initial?: MealEntry[]; title?: string }) {
  const [lists,setLists] = useState<Plan[]>([])
  const [name,setName] = useState(title)
  const [original,setOriginal] = useState('')
  const [items,setItems] = useState(initial)
  const [msg,setMsg] = useState('')
  useEffect(()=>{
    const read = () => setLists(personal<Plan[]>(key,[]))
    read()
    window.addEventListener('storage',read)
    return ()=>window.removeEventListener('storage',read)
  },[])
  function open(plan?:Plan) {
    setOriginal(plan?.name ?? '')
    setName(plan?.name ?? '')
    setItems(plan ? plan.ids.flatMap(id=>MEAL_BY_ID.get(id) ?? []) : [])
    setMsg('')
  }
  function save() {
    const label = name.trim()
    if (!label || !items.length) return setMsg('Name your list and add a stop.')
    if (lists.some(p=>p.name===label && label!==original)) return setMsg('Choose a different name.')
    const next = [...lists.filter(p=>p.name!==original), {name:label,ids:items.map(m=>m.id)}]
    if (!remember(key,next)) return setMsg('Storage unavailable.')
    setLists(next)
    setOriginal(label)
    setMsg('Saved. Find this list under Saved meals.')
  }
  function move(i:number,d:number) {
    const next = [...items]
    next.splice(i+d,0,...next.splice(i,1))
    setItems(next)
    setMsg('')
  }
  const params = new URLSearchParams({plan:'1'})
  items.forEach(m=>params.append('meal',m.id))
  async function download() {
    const text = [name,...items.map((m,i)=>[slot(i),m.venue,placeLine(m),m.ordered, SITE+'/meal/'+m.id+'/', i ? leg(items[i-1],m) : '', i ? route(items[i-1],m) : mapsUrl(m,true)].join('\n'))].join('\n\n')
    const file = new File([text],'obama-eats-trip.txt',{type:'text/plain'})
    if (__APP__ && navigator.canShare?.({files:[file]})) return navigator.share({files:[file]}).catch(()=>{})
    const a = document.createElement('a')
    a.download=file.name
    a.href=URL.createObjectURL(file)
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }
  return <section className="planner">
    <h2>My lists &amp; itineraries</h2>
    <div className="actions"><button className="btn" onClick={()=>open()}>New list</button>
      {lists.map(p=><button className="btn" key={p.name} aria-pressed={original===p.name} onClick={()=>open(p)}>{p.name}</button>)}
    </div>
    <div className="near-row">
      <input value={name} aria-label="List name" maxLength={80} placeholder="Name your trip" onChange={e=>{setName(e.target.value);setMsg('')}}/>
      <select aria-label="Add a stop" value="" onChange={e=>{setItems([...items,MEAL_BY_ID.get(e.target.value)!]);setMsg('')}}>
        <option value="" disabled>Add a stop</option>
        {choices.filter(m=>!items.includes(m)).map(m=><option key={m.id} value={m.id}>{m.venue} · {m.city} · {m.date}</option>)}
      </select>
    </div>
    {!choices.length && !items.length && <p>Bookmark meals to add them here.</p>}
    {items.map((m,i)=><div className="visit-row" key={m.id}>
      {i>0 && <p className="near-note">{leg(items[i-1],m)} · <a onClick={() => restaurantClick(m, 'directions')} href={route(items[i-1],m)} target="_blank" rel="noreferrer">Walking route</a></p>}
      <strong>{slot(i)} · </strong><GuideLink path={restaurantFor(m)?.path ?? '/meal/'+m.id+'/'}>{m.venue}</GuideLink>
      <p>{m.ordered}</p>
      <div className="actions">
        <button className="btn" disabled={!i} onClick={()=>move(i,-1)}>Earlier</button>
        <button className="btn" disabled={i===items.length-1} onClick={()=>move(i,1)}>Later</button>
        <button className="reset" onClick={()=>{setItems(items.filter(x=>x!==m));setMsg('')}}>Remove</button>
      </div>
    </div>)}
    <p className="near-note">Time slots are suggestions. Check opening hours and actual routes before setting out.</p>
    <div className="actions">
      <button className="btn" onClick={save}>Save list</button>
      {items.length>0 && <><button className="btn" onClick={download}>Download itinerary</button>
        <Share label="Share itinerary" path={'/saved/#'+params} text={name || 'My itinerary'}/></>}
      {original && <button className="reset" onClick={()=>{
        if (!confirm('Delete this list? Your bookmarks will stay.')) return
        const next=lists.filter(p=>p.name!==original)
        if (remember(key,next)) {setLists(next);open()}
      }}>Delete list</button>}
    </div>
    <p role="status">{msg}</p>
  </section>
}
