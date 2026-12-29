import { restaurants } from './restaurants'
import { guideByPath } from './guides'
import { useEffect, useState } from 'react'
import STATS from '../data/stats.json'
import { CALENDAR } from './birthday'

/**
 * The grid at /, the map at /map/, the nearest places at /near/, today's
 * date at /today/, the daily game at /play/, the places to tick off at /been/, the
 * numbers at /stats/ (and /stats/<fact>/, the same page led by one fact), one page per
 * calendar day at /birthday/<MM-DD>/, and one page per meal at /meal/<id>/.
 * Each meal and birthday page is also a real file on the server (see
 * scripts/prerender.mjs), so it can be found by search engines and shows a
 * preview when shared, the way FRC's card pages do.
 */
export type Route = { page: 'book' } | { page: 'restaurant'; path: string } | { page: 'timeline' } | { page: 'guide'; path: string } | { page: 'grid' } | { page: 'map' } | { page: 'near' } | { page: 'play' } | { page: 'been' } | { page: 'today' } | { page: 'stats'; fact?: string } | { page: 'birthday'; day: string } | { page: 'meal'; id: string } | { page: 'privacy' } | { page: 'support' } | { page: 'saved' } | { page: 'more' } | { page: 'credits' } | { page: 'missing' }

export function parseRoute(pathname: string): Route {
  const path = pathname.replace(/\/?$/, '/')
  if (!__APP__ && path === '/book/') return { page: 'book' }
  if (path === '/timeline/') return { page: 'timeline' }
  if (restaurants.has(path)) return { page: 'restaurant', path }
  if (path === '/guides/' || guideByPath.has(path)) return { page: 'guide', path }
  const meal = pathname.match(/^\/meal\/([^/]+)\/?$/)
  if (meal) return { page: 'meal', id: decodeURIComponent(meal[1]) }
  const day = pathname.match(/^\/birthday\/(\d\d-\d\d)\/?$/)
  if (day && CALENDAR.includes(day[1])) return { page: 'birthday', day: day[1] }
  const stat = pathname.match(/^\/stats(?:\/([a-z-]+))?\/?$/)
  if (stat && (!stat[1] || stat[1] in STATS)) return { page: 'stats', fact: stat[1] }
  if (/^\/today\/?$/.test(pathname)) return { page: 'today' }
  if (/^\/near\/?$/.test(pathname)) return { page: 'near' }
  if (/^\/play\/?$/.test(pathname)) return { page: 'play' }
  if (/^\/been\/?$/.test(pathname)) return { page: 'been' }
  if (/^\/map\/?$/.test(pathname)) return { page: 'map' }
  if (/^\/privacy\/?$/.test(pathname)) return { page: 'privacy' }
  if (/^\/support\/?$/.test(pathname)) return { page: 'support' }
  if (/^\/saved\/?$/.test(pathname)) return { page: 'saved' }
  if (__APP__) {
    // Pages only the iPhone app has.
    const own = pathname.match(/^\/(more|credits)\/?$/)
    if (own) return { page: own[1] as 'more' | 'credits' }
  }
  if (pathname === '/' || pathname === '/index.html' || pathname === '') return { page: 'grid' }
  return { page: 'missing' }
}

export const statPath = (key: string) => `/stats/${key}/`
export const mealPath = (id: string) => `/meal/${id}/`
export const birthdayPath = (day: string) => `/birthday/${day}/`

export const EVENT = 'oe:navigate'

/** Go to a page inside the site without reloading it. */
export function navigate(href: string, opts: { replace?: boolean; fromGrid?: boolean } = {}) {
  const state = { moreOpen: window.history.state?.moreOpen, fromGrid: Boolean(opts.fromGrid), scroll: 0 }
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
