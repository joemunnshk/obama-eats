import paths from '../../dist-ssr/restaurant-paths.json' with { type: 'json' }

const restaurants = new Set(paths)
const empty = status => new Response(null, {status, headers: {'Cache-Control': 'no-store'}})

export async function onRequest({request, params, env}) {
  if (request.method !== 'POST') return empty(405)
  if (request.headers.get('Origin') !== new URL(request.url).origin) return empty(403)
  if (request.headers.get('Content-Type') !== 'application/json') return empty(415)
  if (Number(request.headers.get('Content-Length')) > 1024) return empty(413)
  const data = await request.json().catch(() => null)
  if (!data || typeof data !== 'object') return empty(400)
  if (!env.DB) return empty(503)
  if (params.action === 'book') {
    if (data.company) return empty(204)
    const email = typeof data.email === 'string' ? data.email.trim() : ''
    if (email.length > 254 || !/^[a-z0-9_+.-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email)) return empty(400)
    await env.DB.prepare('INSERT INTO book_waitlist(email) VALUES (?) ON CONFLICT DO NOTHING').bind(email).run()
  } else if (params.action === 'event') {
    const {event, restaurant = ''} = data
    if (event === 'birthday_search' ? restaurant !== '' :
      !['website','directions','map','restaurant_page'].includes(event) || !restaurants.has(restaurant)) return empty(400)
    await env.DB.prepare(`INSERT INTO daily_events(event, restaurant) VALUES (?, ?)
      ON CONFLICT(day, event, restaurant) DO UPDATE SET clicks = clicks + 1`).bind(event, restaurant).run()
  } else return empty(404)
  return empty(204)
}
