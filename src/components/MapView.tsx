import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import PLACES from '../data/places.json'
import { access, MEAL_LABEL, placeLine, shortDate, type MealEntry } from '../lib/data'
import { locate } from '../lib/location'
import { mealPath } from '../lib/route'

type Spot = { lat: number; lng: number; precise: boolean }
const places = PLACES as Record<string, Spot>

const placeKey = (m: MealEntry) => `${m.venue}|${m.city}|${m.region}|${m.country}`

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * Every meal the filters leave, one circle per place. A circle grows with the
 * number of meals there, slowly and only so far, or Washington covers half the
 * country (Joe, 22 Dec), and carries the same four colours as the meal chips,
 * split into shares where he had more than one kind (Joe, 20 Dec). Whether you
 * can eat there is the checkbox's job, not the colour's. Places located
 * only to their city (no exact match on the map) share the city's point.
 */
const KINDS = ['breakfast', 'lunch', 'dinner', 'snack'] as const

/** A solid colour, or a pie of the meals eaten there. */
function fill(here: MealEntry[]) {
  let at = 0
  const slices = KINDS.flatMap((k) => {
    const n = here.filter((x) => x.meal === k).length
    if (!n) return []
    const from = at
    at += (n / here.length) * 100
    return [`var(--${k}) ${from.toFixed(2)}% ${at.toFixed(2)}%`]
  })
  return `conic-gradient(${slices.join(', ')})`
}

export default function MapView({ meals, onOpen, fitKey }: { fitKey: string; meals: MealEntry[]; onOpen: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const fitted = useRef<string | null>(null)
  const position = useRef<L.CircleMarker | null>(null)
  const [finding, setFinding] = useState(false)
  const [problem, setProblem] = useState('')
  const center = async () => {
    const m = map.current
    if (!m) return
    setFinding(true)
    setProblem('')
    const at = await locate()
    if (map.current !== m) return
    setFinding(false)
    if (typeof at === 'string') {
      setProblem(at === 'refused' ? 'Location is off. Search by city instead.' : 'Could not find your location. Try again or search by city.')
      return
    }
    position.current?.remove()
    position.current = L.circleMarker(at, { radius: 7, color: 'white', fillColor: '#1864bb', fillOpacity: 1 }).bindTooltip('You are here').addTo(m)
    m.setView(at, 12)
  }
  const open = useRef(onOpen)
  open.current = onOpen
  // Only ever set in the app, where everything but the street map works offline.
  const [noMap, setNoMap] = useState('')

  useEffect(() => {
    const m = L.map(box.current!, {
      worldCopyJump: true,
      zoomSnap: 0.5,
      // The wheel scrolls the page until the map is clicked, then zooms it.
      scrollWheelZoom: false,
      // The world stops at the poles, so no blank band shows above or below.
      maxBounds: [[-85, -1000], [85, 1000]],
      maxBoundsViscosity: 1,
    })
    const attribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    let gone = false
    let online: (() => void) | undefined
    if (__APP__) {
      void import('../app/services').then(async ({ services }) => {
        const { tiles } = await services()
        if (gone) return
        if (!tiles.url) return setNoMap('The street map is switched off for now. The circles still work: tap one for its meals.')
        const streets = L.tileLayer(tiles.url, { attribution, maxZoom: tiles.maxZoom, referrerPolicy: 'no-referrer' })
        streets.on('tileerror', () => setNoMap('The street map needs an internet connection. The circles still work: tap one for its meals.'))
        streets.on('tileload', () => setNoMap(''))
        streets.addTo(m)
        online = () => streets.redraw()
        window.addEventListener('online', online)
      })
    } else {
      // OpenStreetMap's own tiles, no key needed. Toned to paper in styles.css.
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution, maxZoom: 19 }).addTo(m)
    }
    m.on('click popupopen', () => m.scrollWheelZoom.enable())
    box.current!.addEventListener('mouseleave', () => m.scrollWheelZoom.disable())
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
      gone = true
      if (online) window.removeEventListener('online', online)
      sized.disconnect()
      el.removeEventListener('click', onClick)
      map.current = null
      fitted.current = null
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
    for (const { spot, meals: here } of byPlace.values()) {
      const size = Math.round(Math.min(46, 16 + Math.log(here.length) * 4.6))
      const venues = new Set(here.map((x) => x.venue))
      const title = venues.size === 1 ? here[0].venue : placeLine(here[0])
      const label = `${title}: ${here.length} ${here.length === 1 ? 'meal' : 'meals'}`
      const c = L.marker([spot.lat, spot.lng], {
        icon: L.divIcon({
          className: 'map-dot',
          html: `<span style="background:${fill(here)}"></span>`,
          iconSize: [size, size],
          popupAnchor: [0, -size / 2],
          tooltipAnchor: [size / 2, 0],
        }),
        alt: label,
        // Small circles sit on top of big ones and stay clickable.
        zIndexOffset: -here.length * 1000,
      })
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
      c.bindTooltip(esc(label))
      c.addTo(group)
      points.push([spot.lat, spot.lng])
    }
    // Rebuild markers for every filter, but only move when the area changes.
    if (fitted.current === fitKey) return
    fitted.current = fitKey
    // The zoom at which the world is as tall as the map.
    const tall = Math.ceil(Math.log2(Math.max(m.getSize().y, 256) / 256) * 2) / 2
    // Off while measuring: Leaflet never answers with less than the minimum.
    m.setMinZoom(0)
    const tooWide = points.length > 1 && m.getBoundsZoom(L.latLngBounds(points), false, L.point(60, 60)) < tall
    m.setMinZoom(tall)
    // A phone cannot fit the whole world: start from the US to Europe, where most meals are.
    if (tooWide) m.setView([20, -60], tall, { animate: false })
    else if (points.length === 1) m.setView(points[0], 12)
    else if (points.length) m.fitBounds(L.latLngBounds(points), { padding: [30, 30], maxZoom: 12 })
    else m.setView([30, 0], 2)
    m.panInsideBounds([[-85, -1000], [85, 1000]], { animate: false })
  }, [meals, fitKey])

  return (
    <main className="map-wrap">
      <div className="map-holder">
        <div ref={box} className="map" role="region" aria-label="Map of meals" />
        <button className="btn map-locate" type="button" disabled={finding} onClick={center}>
          {finding ? 'Locating…' : 'Near me'}
        </button>
        {noMap && <p className="map-offline" role="status">{noMap}</p>}
      </div>
      {problem && <p role="status">{problem}</p>}
      {!meals.length && <p role="status">No meals to map. Try clearing your filters.</p>}
      <p className="map-key">
        {KINDS.map((k) => (
          <span key={k} className={`key-item meal-${k}`}>
            <span className="dot" aria-hidden="true" /> {MEAL_LABEL[k]}
          </span>
        ))}
        <span className="map-key-note">Bigger circles mean more meals, and split ones mean different kinds. {__APP__ ? 'Tap' : 'Click'} one for the list.</span>
      </p>
    </main>
  )
}
