import { enabled, sync } from './cloud'
import { useEffect, useState, type ReactNode } from 'react'
import leaflet from '../../node_modules/leaflet/LICENSE?raw'
import react from '../../node_modules/react/LICENSE?raw'
import capacitor from '../../node_modules/@capacitor/core/LICENSE?raw'
import merriweather from '../../node_modules/@fontsource-variable/merriweather/LICENSE?raw'
import publicSans from '../../node_modules/@fontsource-variable/public-sans/LICENSE?raw'
import { MEALS_ONLY, shortDate, type MealEntry } from '../lib/data'
import { isPlainClick, navigate } from '../lib/route'
import { turnOff, turnOn, useDaily } from './daily'

function Row({ to, children }: { to: string; children: ReactNode }) {
  return (
    <li>
      <a
        href={to}
        onClick={(ev) => {
          if (!isPlainClick(ev)) return
          ev.preventDefault()
          navigate(to)
          window.scrollTo(0, 0)
        }}
      >
        {children}
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </a>
    </li>
  )
}

function DailyMeal() {
  const daily = useDaily()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  const apply = async (on: boolean, time: string) => {
    setProblem('')
    setBusy(true)
    if (!on) await turnOff()
    else {
      const said = await turnOn(time)
      if (said === 'refused') setProblem('Notifications are off for Obama Eats. Turn them on in your iPhone’s Settings, under Notifications, then try again.')
      if (said === 'failed') setProblem('That did not work. Try again.')
    }
    setBusy(false)
  }

  return (
    <section className="daily">
      <label className="daily-row">
        <span>
          <strong>Daily meal</strong>
          <span className="daily-say">A notification each day with a meal he ate on that date, or the closest one on record.</span>
        </span>
        <input type="checkbox" role="switch" checked={daily.on} disabled={busy} onChange={(ev) => void apply(ev.target.checked, daily.time)} />
      </label>
      {daily.on && (
        <label className="daily-row">
          <span>Time</span>
          <input type="time" required value={daily.time} disabled={busy} onChange={(ev) => ev.target.value && void apply(true, ev.target.value)} />
        </label>
      )}
      <p className="near-note" role="status">
        {problem || (daily.on ? 'Set for the next 60 days. Opening the app sets more.' : '')}
      </p>
    </section>
  )
}

function CloudSettings() {
  const [on,setOn] = useState(enabled)
  const [status,setStatus] = useState('')
  const [busy,setBusy] = useState(false)
  useEffect(()=>{
    const failed = () => setStatus('iCloud unavailable. Changes remain on this device.')
    window.addEventListener('oe:sync-error',failed)
    return ()=>window.removeEventListener('oe:sync-error',failed)
  },[])
  async function update(first:boolean) {
    setBusy(true)
    try {
      await sync(first)
      setOn(true)
      setStatus('Sync requested. Updates can take a few minutes.')
    } catch {
      if (first) localStorage.removeItem('oe:sync')
      setStatus('Could not sync. Check your iCloud account and connection.')
    } finally { setBusy(false) }
  }
  return <section><h2>iCloud</h2>
    <p>Sync bookmarks, visited places and itineraries. Private notes and photos stay here. After the initial merge the most recent edit to each list wins.</p>
    <button className="btn" disabled={busy} onClick={()=> {
      if (!on) return void update(true)
      localStorage.removeItem('oe:sync')
      setOn(false)
      setStatus('Sync off. Existing copies are kept.')
    }}>{on ? 'Turn off sync' : 'Enable iCloud sync'}</button>
    {on && <button className="btn" disabled={busy} onClick={()=>update(false)}>Sync now</button>}
    <p role="status">{status}</p>
  </section>
}

export function MorePage() {
  return (
    <article className="meal-page info-page">
      <h1 className="meal-title">More</h1>
      <DailyMeal />
      <CloudSettings/>
      <ul className="rows">
        <Row to="/timeline/">Presidential timeline</Row>
        <Row to="/guides/">City guides &amp; collections</Row>
        <Row to="/play/">Daily game: what did he order?</Row>
        <Row to="/been/">How many have you eaten at?</Row>
        <Row to="/stats/">The numbers</Row>
        <Row to="/support/">Help and contact</Row>
        <Row to="/privacy/">Privacy</Row>
        <Row to="/credits/">Photo credits and licences</Row>
      </ul>
      <p className="near-note">
        Obama Eats is an unofficial, independent record. It is not affiliated with or endorsed by Barack Obama, the Obama
        Foundation, the White House or any restaurant listed. It is not a food delivery service and is not connected
        to one.
      </p>
    </article>
  )
}

const SOFTWARE: [string, string][] = [
  ['Leaflet', leaflet],
  ['React', react],
  ['Capacitor', capacitor],
  ['Merriweather', merriweather],
  ['Public Sans', publicSans],
]

/** Every photo in the app, once, with its maker, licence and original. */
export function CreditsPage() {
  const seen = new Map<string, MealEntry>()
  for (const m of MEALS_ONLY) if (m.image && !seen.has(m.image.page ?? m.image.local!)) seen.set(m.image.page ?? m.image.local!, m)
  return (
    <article className="meal-page info-page">
      <h1 className="meal-title">Photo credits and licences</h1>
      <p>
        Each photo is also credited on its meal's page. They have been made smaller and may be cropped on screen. Creative
        Commons photos stay under the licence named here.
      </p>
      <ul className="credit-list">
        {[...seen.values()].map((m) => (
          <li key={m.id}>
            <span className="credit-what">
              {m.venue}, {shortDate(m.date)}
            </span>
            <a href={m.image!.page} target="_blank" rel="noreferrer">
              {m.image!.credit}
            </a>
            {m.image!.licenceUrl && (
              <a href={m.image!.licenceUrl} target="_blank" rel="noreferrer">
                {m.image!.licence} licence
              </a>
            )}
          </li>
        ))}
      </ul>
      <h2>Maps</h2>
      <p>
        Map data and place positions ©{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OpenStreetMap contributors
        </a>
        , under the Open Database Licence.
      </p>
      <h2>Software and typefaces</h2>
      {SOFTWARE.map(([name, text]) => (
        <details key={name} className="behind">
          <summary>{name}</summary>
          <pre>{text}</pre>
        </details>
      ))}
    </article>
  )
}
