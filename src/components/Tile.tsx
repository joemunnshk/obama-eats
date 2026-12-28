import { tileDish } from '../lib/dishes'
import { BookmarkIcon } from '../app/icons'
import { useSaved, toggleSaved } from '../app/saved'
import { placeKey, useBeen } from '../lib/been'
import { isPlainClick, mealPath } from '../lib/route'
import type { DayRun } from '../lib/runs'
import { ACCESS_LABEL, access, isMenu, MEAL_LABEL, photoBadge, thumbSrc, dayNumber, placeLine, shortDate, type Entry } from '../lib/data'

/**
 * One tile. A meal with a photograph shows it; a meal without one gets a
 * printed menu card with the venue's name; a day with no known meal is the
 * same card, blank, so it reads as a gap in the record rather than a meal.
 */
export function Tile({ entry: e, onOpen, eager = false }: { entry: Entry; onOpen: () => void; eager?: boolean }) {
  const been = useBeen()
  const saved = useSaved().includes(e.id)
  if (e.kind === 'day') {
    const place = placeLine(e)
    return (
      <button type="button" className="tile tile-day" onClick={onOpen}>
        <div className="tile-face">
          <div className="menu-card menu-card-blank">
            <span className="menu-card-kicker">Day {dayNumber(e.date).toLocaleString('en-GB')}</span>
            <span className="menu-card-title">No known meal</span>
          </div>
        </div>
        <div className="tile-info">
          <div className="tile-meta">
            <span>{shortDate(e.date)}</span>
          </div>
          <h2 className="tile-name">{place || 'Location not yet recorded'}</h2>
        </div>
      </button>
    )
  }

  return (
    // A real link, so a meal can be opened in a new tab or copied.
    <div className="tile-shell">
    <button type="button" className="tile-save" aria-label={`Save ${e.venue}`} aria-pressed={saved} onClick={() => toggleSaved(e.id)}>
      <BookmarkIcon filled={saved} />
    </button>
    <a
      className="tile"
      href={mealPath(e.id)}
      onClick={(ev) => {
        if (!isPlainClick(ev)) return
        ev.preventDefault()
        onOpen()
      }}
    >
      <div className="tile-face">
        {e.image ? (
          <>
            <img src={thumbSrc(e.image)} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" />
            {(e.likely || photoBadge(e.image)) && <span className="tile-photo-label">{e.likely ? 'Likely meal' : photoBadge(e.image)}</span>}
          </>
        ) : (
          <div className="menu-card">
            <span className="menu-card-kicker">{e.likely ? `Likely ${e.meal}` : MEAL_LABEL[e.meal]}</span>
            <span className="menu-card-title">{e.venue}</span>
            {e.ordered && <span className="menu-card-dish">{e.ordered}</span>}
          </div>
        )}
      </div>
      <div className="tile-info">
        <div className="tile-meta">
          <span className={`meal-tag meal-${e.meal}`}>
            <span className="dot" aria-hidden="true" />
            {MEAL_LABEL[e.meal]}
          </span>
          <span className="tile-date">
            {e.dateConfidence === 'approximate' && 'c. '}
            {shortDate(e.date)}
          </span>
        </div>
        <h2 className="tile-name">{e.venue}</h2>
        <p className="tile-place">{placeLine(e)}</p>
        {e.ordered && e.image ? (
          <p className="tile-dish">{isMenu(e) && !/^on the/i.test(e.ordered) && <strong>Menu · </strong>}{tileDish(e)}</p>
        ) : (
          e.with.length > 0 && <p className="tile-with">With {e.with.join(', ')}</p>
        )}
        <AccessTag a={access(e)} been={been.has(placeKey(e))} />
      </div>
    </a>
    </div>
  )
}

/** A gap in the record: several empty days in one box. Opening it lists each day. */
export function RunTile({ run, onOpen }: { run: DayRun; onOpen: () => void }) {
  return (
    <button type="button" className="tile tile-day" onClick={onOpen}>
      <div className="tile-face">
        <div className="menu-card menu-card-blank">
          <span className="menu-card-kicker">{run.days} days</span>
          <span className="menu-card-title">No known meal</span>
        </div>
      </div>
      <div className="tile-info">
        <div className="tile-meta">
          <span>{dateSpan(run.from, run.to)}</span>
        </div>
        <h2 className="tile-name">Show each day</h2>
      </div>
    </button>
  )
}

/** "2 to 8 Jan 2017", saying the month and year once when they are the same. */
function dateSpan(from: string, to: string) {
  const [a, b] = [shortDate(from).split(' '), shortDate(to).split(' ')]
  const start = a[2] !== b[2] ? a : a[1] !== b[1] ? a.slice(0, 2) : a.slice(0, 1)
  return `${start.join(' ')} to ${b.join(' ')}`
}

/** Whether a reader could go and eat there. Nothing for private places, to keep the tiles quiet. */
export function AccessTag({ a, been = false }: { a: ReturnType<typeof access>; been?: boolean }) {
  if (a === 'private') return null
  return (
    <p className={`access access-${a}${been ? ' visited' : ''}`}>
      <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
        {a === 'closed' ? (
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        ) : (
          <path d="M5 2v5a1.5 1.5 0 0 0 3 0V2M6.5 7v7M11 2c-1.2 0-2 1.6-2 4s.8 3 2 3v5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        )}
      </svg>
      {a === 'closed' ? ACCESS_LABEL.closed : been ? "You've eaten here" : a === 'open' ? 'You can eat here' : 'May still be open'}
    </p>
  )
}
