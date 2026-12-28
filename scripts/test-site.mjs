// Run after the web build. Exercise the Pages handler against an ephemeral database.
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { onRequest } from '../functions/api/[action].js'
import paths from '../dist-ssr/restaurant-paths.json' with { type: 'json' }

const db = new DatabaseSync(':memory:')
db.exec(readFileSync('scripts/site.sql', 'utf8'))
const env = { DB: { prepare: sql => ({ bind: (...args) => ({ run: () => db.prepare(sql).run(...args) }) }) } }
async function send(action, data, origin = 'https://obamaeats.com') {
  const request = new Request('https://obamaeats.com/api/' + action, {
    method: 'POST', headers: { origin, 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  })
  return (await onRequest({ request, params: { action }, env })).status
}
assert.equal(await send('book', { email: 'invalid' }), 400)
assert.equal(await send('book', { email: 'test@example.org' }, 'https://example.org'), 403)
for (const email of ['test@example.org', 'TEST@example.org']) assert.equal(await send('book', {email}), 204)
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM book_waitlist').get().n, 1)
assert.equal(await send('event', { event: 'website', restaurant: 'unknown' }), 400)
for (const event of ['restaurant_page', 'website', 'directions', 'map']) {
  assert.equal(await send('event', {event, restaurant: paths[0]}), 204)
}
for (let i = 0; i < 2; i++) assert.equal(await send('event', {event: 'birthday_search'}), 204)
assert.equal(db.prepare("SELECT clicks FROM daily_events WHERE event='birthday_search' AND restaurant=''").get().clicks, 2)
db.close()
