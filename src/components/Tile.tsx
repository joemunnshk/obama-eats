import { MEAL_LABEL, photoSrc, dayNumber, placeLine, shortDate, type Entry } from '../lib/data'

/**
 * One tile. A meal with a photograph shows it; a meal without one gets a
 * printed menu card with the venue's name; a day with no known meal is the
 * same card, blank, so it reads as a gap in the record rather than a meal.
 */
export function Tile({ entry: e, onOpen }: { entry: Entry; onOpen: () => void }) {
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
    <button type="button" className="tile" onClick={onOpen}>
      <div className="tile-face">
        {e.image ? (
          <img src={photoSrc(e.image)} alt="" loading="lazy" decoding="async" />
        ) : (
          <div className="menu-card">
            <span className="menu-card-kicker">{MEAL_LABEL[e.meal]}</span>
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
        {e.with.length > 0 && <p className="tile-with">With {e.with.join(', ')}</p>}
      </div>
    </button>
  )
}
