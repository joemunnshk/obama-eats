import { useEffect, useState } from 'react'
import type { MealEntry, Source } from '../lib/data'

const records = new Map<string, Record<string,Source[]>>()
export function Sources({meal}: {meal:MealEntry}) {
  const year = meal.date.slice(0,4)
  const [links,setLinks] = useState<Source[]|undefined>(() => {
    if (__APP__ || import.meta.env.SSR || import.meta.env.DEV) return meal.sources
    const html = document.querySelector<HTMLElement>('.detail-sources')
    if (html?.dataset.meal === meal.id) return [...html.querySelectorAll('a')].map(a=>({url:a.getAttribute('href')!, title:a.textContent ?? ''}))
    return records.get(year)?.[meal.id]
  })
  const [failed,setFailed] = useState(false)
  useEffect(()=>{
    if (links) return
    const abort = new AbortController()
    fetch('/records/'+year+'.json',{signal:abort.signal}).then(res=>{
      if (!res.ok) throw Error()
      return res.json()
    }).then(data=>{
      records.set(year,data)
      setLinks(data[meal.id] ?? [])
    }).catch(()=>{if (!abort.signal.aborted) setFailed(true)})
    return ()=>abort.abort()
  },[links,meal.id,year])
  if (failed) return <p>Sources unavailable. <a href={'/meal/'+meal.id+'/'}>Reload meal</a></p>
  if (!links?.length) return null
  return <div className="detail-sources" data-meal={meal.id}>
    <h2>Sources</h2>
    <ul>{links.map((s,i)=><li key={i}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>)}</ul>
  </div>
}
