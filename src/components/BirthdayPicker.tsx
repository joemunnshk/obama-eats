import { countSearch } from '../lib/events'
import { useState } from 'react'
import { DAYS_IN, dayKey } from '../lib/birthday'
import { monthName } from '../lib/data'
import { birthdayPath, navigate } from '../lib/route'

/** Month and day only. No year is asked for, and nothing is stored. */
export function BirthdayPicker({ title }: { title: string }) {
  const [month, setMonth] = useState('')
  const [day, setDay] = useState('')
  const last = month ? DAYS_IN[Number(month) - 1] : 31

  return (
    <form
      className="bday"
      onSubmit={(ev) => {
        ev.preventDefault()
        countSearch()
        navigate(birthdayPath(dayKey(Number(month), Number(day))))
        window.scrollTo(0, 0)
      }}
    >
      <h2>{title}</h2>
      <div className="bday-row">
        <select
          aria-label="Month"
          required
          value={month}
          onChange={(e) => {
            setMonth(e.target.value)
            if (Number(day) > DAYS_IN[Number(e.target.value) - 1]) setDay('')
          }}
        >
          <option value="">Month</option>
          {DAYS_IN.map((_, i) => (
            <option key={i} value={i + 1}>
              {monthName(i + 1)}
            </option>
          ))}
        </select>
        <select aria-label="Day" required value={day} onChange={(e) => setDay(e.target.value)}>
          <option value="">Day</option>
          {Array.from({ length: last }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-main">
          Show me
        </button>
      </div>
    </form>
  )
}
