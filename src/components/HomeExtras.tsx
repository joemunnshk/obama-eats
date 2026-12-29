import { useEffect, useState } from 'react'
import { GuideLink } from './Guides'
import { Contribution } from './Contribution'
import { remember } from '../lib/personal'

const shortcuts = [
  { label: 'Today', path: '/today/', icon: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M8 15h3v3H8Z' },
  { label: 'Timeline', path: '/timeline/', icon: 'M3 5v5h5M3 10a9 9 0 1 1 1.6 7M12 7v5l3 2' },
  { label: 'Quiz', path: '/play/', icon: 'M9 9a3 3 0 1 1 5 2.3c-1 1-2 1-2 2.7m0 3v.1M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Z' },
  { label: 'Stats', path: '/stats/', icon: 'M4 20h16M6 16v-5m6 5V4m6 12V8' },
  { label: 'Book', path: '/book/', icon: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14' },
]

function ShortcutIcon({ path }: { path: string }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={path} />
  </svg>
}

export function MoreMenu({ pathname }: { pathname: string }) {
  const [adding, setAdding] = useState(false)
  return <>
    <nav className="more-shortcuts" aria-label="More options">
      {shortcuts.map(({ label, path, icon }) => __APP__ && path === '/book/' ? null : (
        <GuideLink key={path} path={path} current={pathname === path}><ShortcutIcon path={icon} />{label}</GuideLink>
      ))}
      <button type="button" aria-expanded={adding} aria-controls="add-meal" onClick={() => setAdding(!adding)}>
        <ShortcutIcon path="M12 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M9 15l1-4 9-9 3 3-9 9-4 1ZM17 4l3 3" />Add meal
      </button>
    </nav>
    <div id="add-meal" hidden={!adding}><Contribution inline /></div>
  </>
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
