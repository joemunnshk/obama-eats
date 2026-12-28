import { useEffect, useState } from 'react'
import { GuideLink } from './Guides'
import { MealAnchor } from './MealAnchor'
import { MEAL_BY_ID } from '../lib/data'
import { personal, remember } from '../lib/personal'

export function HomeExtras() {
  const [recent,setRecent] = useState<string[]>([])
  useEffect(()=>setRecent(personal<string[]>('oe:recent',[])),[])
  return <section className="home-extras" aria-label="Discover">
    <GuideLink path="/city/washington-dc/">City guide · Washington, DC</GuideLink>
    <GuideLink path="/collection/burgers/">Collection · Every burger</GuideLink>
    {recent.length > 0 && <div>Recently viewed {recent.slice(0,3).map(id=>{
      const m = MEAL_BY_ID.get(id)
      return m && <MealAnchor key={id} id={id}>{m.venue}</MealAnchor>
    })}</div>}
  </section>
}

export function Appearance() {
  const [mode,setMode] = useState('system')
  useEffect(()=>setMode(personal('oe:theme','system')),[])
  useEffect(()=>{
    const query = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => document.documentElement.dataset.theme = mode === 'system' ? (query.matches ? 'dark' : 'light') : mode
    apply()
    query.addEventListener('change',apply)
    return ()=>query.removeEventListener('change',apply)
  },[mode])
  return <label>Appearance <select value={mode} onChange={e=>{setMode(e.target.value);remember('oe:theme',e.target.value)}}>
    <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
  </select></label>
}
