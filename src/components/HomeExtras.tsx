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

export function ThemeButton() {
  const [dark, setDark] = useState(false)
  useEffect(() => setDark(document.documentElement.dataset.theme === 'dark'), [])

  function toggle() {
    const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme
    setDark(theme === 'dark')
    remember('oe:theme', theme)
  }

  return (
    <button type="button" className="theme-button" aria-label="Dark mode" aria-pressed={dark}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggle}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" />
          </>
        ) : <path d="M21 14a9.3 9.3 0 0 1-11-11A9.2 9.2 0 1 0 21 14Z" />}
      </svg>
    </button>
  )
}
