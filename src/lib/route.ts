import { useEffect, useState } from 'react'
import { CALENDAR } from './birthday'

/**
 * The grid at /, the map at /map/, the nearest places at /near/, one page per
 * calendar day at /birthday/<MM-DD>/, and one page per meal at /meal/<id>/.
 * Each meal and birthday page is also a real file on the server (see
 * scripts/prerender.mjs), so it can be found by search engines and shows a
 * preview when shared, the way FRC's card pages do.
 */
export type Route = { page: 'grid' } | { page: 'map' } | { page: 'near' } | { page: 'birthday'; day: string } | { page: 'meal'; id: string } | { page: 'missing' }

export function parseRoute(pathname: string): Route {
  const meal = pathname.match(/^\/meal\/([^/]+)\/?$/)
  if (meal) return { page: 'meal', id: decodeURIComponent(meal[1]) }
  const day = pathname.match(/^\/birthday\/(\d\d-\d\d)\/?$/)
  if (day && CALENDAR.includes(day[1])) return { page: 'birthday', day: day[1] }
  if (/^\/near\/?$/.test(pathname)) return { page: 'near' }
  if (/^\/map\/?$/.test(pathname)) return { page: 'map' }
  if (pathname === '/' || pathname === '/index.html' || pathname === '') return { page: 'grid' }
  return { page: 'missing' }
}

export const mealPath = (id: string) => `/meal/${id}/`
export const birthdayPath = (day: string) => `/birthday/${day}/`

const EVENT = 'oe:navigate'

/** Go to a page inside the site without reloading it. */
export function navigate(href: string, opts: { replace?: boolean; fromGrid?: boolean } = {}) {
  const state = { fromGrid: Boolean(opts.fromGrid), scroll: 0 }
  if (opts.replace) window.history.replaceState(state, '', href)
  else window.history.pushState(state, '', href)
  window.dispatchEvent(new Event(EVENT))
}

/** The current location, re-read whenever it changes. */
export function useLocation(initial: string) {
  const [loc, setLoc] = useState(initial)
  useEffect(() => {
    const read = () => setLoc(window.location.pathname + window.location.search)
    window.addEventListener('popstate', read)
    window.addEventListener(EVENT, read)
    return () => {
      window.removeEventListener('popstate', read)
      window.removeEventListener(EVENT, read)
    }
  }, [])
  return loc
}

/**
 * A plain left click on an internal link, which the app handles itself.
 * Modified clicks (new tab, new window) are left to the browser.
 */
export function isPlainClick(ev: React.MouseEvent) {
  return ev.button === 0 && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey && !ev.altKey
}
