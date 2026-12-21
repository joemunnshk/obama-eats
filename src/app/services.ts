import { SITE } from '../lib/site'

/**
 * Map pictures and place search come from OpenStreetMap, whose rules say an
 * app must be able to change or stop using them without an update. So their
 * addresses are read from the website, the first time either is needed.
 */
export type Services = { tiles: { url: string | null; maxZoom: number }; search: { url: string | null } }

const BUILT_IN: Services = {
  tiles: { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxZoom: 19 },
  search: { url: 'https://nominatim.openstreetmap.org/search' },
}
const KEY = 'oe:services'

const link = (x: unknown) => x === null || (typeof x === 'string' && x.startsWith('https://'))

function valid(x: unknown): x is Services {
  const s = x as Services | null
  return Boolean(s?.tiles && s.search && link(s.tiles.url) && link(s.search.url) && typeof s.tiles.maxZoom === 'number')
}

function lastKnown(): Services {
  try {
    const s: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? 'null')
    if (valid(s)) return s
  } catch {
    // Fall through to the ones the app was built with.
  }
  return BUILT_IN
}

let asked: Promise<Services> | null = null

export function services(): Promise<Services> {
  asked ??= fetch(`${SITE}/app-config.json`, { signal: AbortSignal.timeout(4000), credentials: 'omit' })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((s: unknown) => {
      if (!valid(s)) throw new Error('app-config.json is not as expected')
      window.localStorage.setItem(KEY, JSON.stringify(s))
      return s
    })
    .catch(() => {
      asked = null // Offline now. Ask again next time.
      return lastKnown()
    })
  return asked
}
