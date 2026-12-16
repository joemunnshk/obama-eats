import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import PLACES from '../data/places.json'
import { access, MEAL_LABEL, placeLine, shortDate, type MealEntry } from '../lib/data'
import { mealPath } from '../lib/route'

type Spot = { lat: number; lng: number; precise: boolean }
const places = PLACES as Record<string, Spot>

const placeKey = (m: MealEntry) => `${m.venue}|${m.city}|${m.region}|${m.country}`

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * Every meal the filters leave, one circle per place. A circle grows with the
 * number of meals there, and is red where you can still eat. Places located
 * only to their city (no exact match on the map) share the city's point.
 */
export default function MapView({ meals, onOpen }: { meals: MealEntry[]; onOpen: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const open = useRef(onOpen)
  open.current = onOpen

  useEffect(() => {
    const m = L.map(box.current!, { worldCopyJump: true, zoomSnap: 0.5 })
    // OpenStreetMap's own tiles, no key needed. Toned to paper in styles.css.
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(m)
    layer.current = L.layerGroup().addTo(m)
    map.current = m
    // Links inside popups open the meal page in the app, not by reloading.
    const onClick = (ev: MouseEvent) => {
      const a = (ev.target as HTMLElement).closest<HTMLAnchorElement>('a[data-meal]')
      if (!a || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button !== 0) return
      ev.preventDefault()
      open.current(a.dataset.meal!)
    }
    box.current!.addEventListener('click', onClick)
    const el = box.current!
    // The map stays mounted while a meal page is open, hidden. Coming back,
    // it has to measure itself again or only a corner of it draws.
    const sized = new ResizeObserver(() => m.invalidateSize())
    sized.observe(el)
    return () => {
      sized.disconnect()
      el.removeEventListener('click', onClick)
      m.remove()
    }
  }, [])

  useEffect(() => {
    const m = map.current!
    const group = layer.current!
    group.clearLayers()
    const byPlace = new Map<string, { spot: Spot; meals: MealEntry[] }>()
    for (const meal of meals) {
      const spot = places[placeKey(meal)]
      if (!spot) continue
      const k = `${spot.lat},${spot.lng}`
      const g = byPlace.get(k) ?? { spot, meals: [] }
      g.meals.push(meal)
      byPlace.set(k, g)
    }
    const points: L.LatLngExpression[] = []
    // Biggest first, so small circles sit on top and stay clickable.
    const groups = [...byPlace.values()].sort((a, b) => b.meals.length - a.meals.length)
    for (const { spot, meals: here } of groups) {
      const eat = here.some((x) => access(x) === 'open')
      const c = L.circleMarker([spot.lat, spot.lng], {
        radius: 5 + Math.sqrt(here.length) * 3,
        color: '#f7f3ea',
        weight: 1.5,
        fillColor: eat ? '#b3261e' : '#14213d',
        fillOpacity: 0.85,
      })
      const venues = new Set(here.map((x) => x.venue))
      const title = venues.size === 1 ? here[0].venue : placeLine(here[0])
      const rows = here
        .slice()
        .sort((a, b) => a.date.localeCompare(b.date))
        .map(
          (x) =>
            `<li><a href="${mealPath(x.id)}" data-meal="${esc(x.id)}"><span class="pop-meta meal-${x.meal}"><span class="dot"></span>${MEAL_LABEL[x.meal]} · ${shortDate(x.date)}</span>${venues.size > 1 ? `<span class="pop-venue">${esc(x.venue)}</span>` : ''}${access(x) === 'open' ? '<span class="pop-eat">You can eat here</span>' : ''}</a></li>`,
        )
        .join('')
      c.bindPopup(
        `<div class="pop"><p class="pop-title">${esc(title)}</p><p class="pop-place">${esc(placeLine(here[0]))}${spot.precise ? '' : ' (pinned to the city)'}</p><ul>${rows}</ul></div>`,
        { maxWidth: 280, maxHeight: 260 },
      )
      c.bindTooltip(`${esc(title)}: ${here.length} ${here.length === 1 ? 'meal' : 'meals'}`)
      c.addTo(group)
      points.push([spot.lat, spot.lng])
    }
    if (points.length === 1) m.setView(points[0], 12)
    else if (points.length) m.fitBounds(L.latLngBounds(points), { padding: [30, 30], maxZoom: 12 })
    else m.setView([30, 0], 2)
  }, [meals])

  return (
    <main className="map-wrap">
      <div ref={box} className="map" role="region" aria-label="Map of meals" />
      <p className="map-key">
        <span className="key-dot key-eat" /> Somewhere you can still eat
        <span className="key-dot" /> Everywhere else
        <span className="map-key-note">Bigger circles mean more meals. Click one for the list.</span>
      </p>
    </main>
  )
}
