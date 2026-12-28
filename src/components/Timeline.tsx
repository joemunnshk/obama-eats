import { Contribution } from './Contribution'
import { useState } from 'react'
import { DAYS_IN_OFFICE, REPORTED, longDate, placeLine } from '../lib/data'
import { GUIDES } from '../lib/guides'
import { GuideLink } from './Guides'
import { MealLink } from './MealPage'

const milestones = [
  ['2009-01-20','First inauguration'], ['2012-11-06','Election night'], ['2013-01-21','Second public inauguration'],
  ['2016-11-08','Election night 2016'], ['2017-01-20','Last day']
]
const days = new Map<string, typeof REPORTED>()
for (const m of REPORTED) days.set(m.date, [...(days.get(m.date) ?? []), m])

export default function Timeline() {
  const [date, setDate] = useState(DAYS_IN_OFFICE[0])
  const year = date.slice(0,4)
  const meals = days.get(date) ?? []
  const trips = GUIDES.filter(g => g.trip && g.meals[0].date.startsWith(year))
  return <article className="meal-page guides">
    <h1 className="meal-title">Eight years at the table</h1>
    <p className="detail-lede">{longDate(date)}</p>
    <input className="scrub" aria-label="Day in office" aria-valuetext={longDate(date)} type="range" min={0} max={DAYS_IN_OFFICE.length-1} value={DAYS_IN_OFFICE.indexOf(date)} onChange={e=>setDate(DAYS_IN_OFFICE[Number(e.target.value)])}/>
    <div className="actions">{milestones.map(([d,label])=><button className="btn" key={d} onClick={()=>setDate(d)}>{label}</button>)}</div>
    <h2>{year} · Reported meals</h2>
    <div className="year-tabs">{Array.from({length:9},(_,i)=>String(2009+i)).map(y=><button key={y} aria-pressed={year===y} onClick={()=>setDate(DAYS_IN_OFFICE.find(d=>d.startsWith(y))!)}>{y}</button>)}</div>
    <div className="heat">{DAYS_IN_OFFICE.filter(d=>d.startsWith(year)).map(d=>{
      const list = days.get(d) ?? []
      const title = [longDate(d), list.length + ' meals', ...new Set(list.map(placeLine))].join(' · ')
      return <button key={d} title={title} aria-label={title} aria-pressed={date===d} data-level={Math.min(3,list.length)} onClick={()=>setDate(d)}/>
    })}</div>
    <p className="near-note">Each square is one day, in date order. Stronger colour means more meals. Blank days have no reported meal.</p>
    <h2>{longDate(date)}</h2>
    <div aria-live="polite">{meals.length ? meals.map(m=><MealLink key={m.id} meal={m} dish/>) : <><p>No reported meal on this date.</p><Contribution date={date} /></>}</div>
    {trips.length > 0 && <><h2>Abroad in {year}</h2><div className="guide-index">{trips.map(g=><GuideLink key={g.path} path={g.path}>{g.title}</GuideLink>)}</div></>}
  </article>
}
