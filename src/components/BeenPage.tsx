import { useMemo, useState } from 'react'
import { canEatAt, MEALS_ONLY, OPEN_PLACES, plainVenue, type MealEntry } from '../lib/data'
import { placeKey, toggleBeen, useBeen } from '../lib/been'
import { MealAnchor } from './MealAnchor'
import { SaveImage } from './SaveImage'
import { Share } from './Share'

/** Every place still open, to tick off, with a score to send. */
export function BeenPage() {
  const been = useBeen()
  const groups = useMemo(() => {
    const places = new Map<string, MealEntry>()
    for (const m of MEALS_ONLY) if (canEatAt(m)) places.set(placeKey(m), places.get(placeKey(m)) ?? m)
    const by = new Map<string, MealEntry[]>()
    for (const m of places.values()) {
      const k = m.country === 'United States' ? m.region : m.country
      by.set(k, [...(by.get(k) ?? []), m])
    }
    const us = (list: MealEntry[]) => (list[0].country === 'United States' ? 0 : 1)
    return [...by].sort((a, b) => us(a[1]) - us(b[1]) || a[0].localeCompare(b[0]))
  }, [])
  // Only places on the list: a place ticked before it closed no longer counts.
  const n = groups.reduce((s, [, list]) => s + list.filter((m) => been.has(placeKey(m))).length, 0)

  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  const terms = query.trim().split(/\s+/).map(normalize)
  const visible = groups.flatMap(([name, list]) => {
    const matches = list.filter((m) => {
      if (status !== 'all' && been.has(placeKey(m)) !== (status === 'visited')) return false
      const text = normalize([m.venue, m.city, m.region, m.country].join(' '))
      return terms.every((term) => text.includes(term))
    })
    return matches.length ? [{ name, list: matches }] : []
  })

  return (
    <article className="meal-page been-page">
      <h1 className="meal-title">How many of Obama’s places have you eaten at?</h1>
      <p className="detail-lede">He ate at all {OPEN_PLACES} of these as president, and they are still open. Tick the ones you have been to.</p>
      <div className="been-score">
        <p role="status">
          <strong>{n}</strong> of {OPEN_PLACES}
        </p>
        {n > 0 && (
          <div className="actions">
            <Share label="Share your score" text={`I’ve eaten at ${n} of the ${OPEN_PLACES} places Obama ate at that are still open. How many have you?`} path="/been/" />
            <SaveImage name="obama-eats-score" kicker="Places Obama ate at as president" lead="I’ve eaten at" food={`${n} of ${OPEN_PLACES}`} foot="How many have you?" />
          </div>
        )}
      </div>
      <div className="near-row been-filters">
        <input type="search" placeholder="Restaurant, city or state" aria-label="Search places" value={query} onChange={(ev) => setQuery(ev.target.value)} />
        <select aria-label="Visit status" value={status} onChange={(ev) => setStatus(ev.target.value)}>
          <option value="all">All places</option>
          <option value="visited">Visited</option>
          <option value="unvisited">Not visited</option>
        </select>
      </div>
      {!visible.length && <p role="status">No places match. <button className="reset" onClick={() => { setQuery(''); setStatus('all') }}>Clear filters</button></p>}
      {visible.map(({ name, list }) => (
        <section key={name} className="been-group">
          <h2>{name}</h2>
          <ul>
            {list.map((m) => (
              <li key={m.id}>
                <label>
                  <input type="checkbox" checked={been.has(placeKey(m))} onChange={() => toggleBeen(placeKey(m))} />
                  <span>
                    {plainVenue(m)}
                    <span className="been-city">{m.city}</span>
                  </span>
                </label>
                <MealAnchor id={m.id} label={`What he ate at ${plainVenue(m)}`}>
                  His meal
                </MealAnchor>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="bday-near">Your ticks are saved on this device only.</p>
    </article>
  )
}
