import { useEffect, useRef } from 'react'
import { ACCESS_LABEL, access, MEAL_LABEL, photoSrc, dayNumber, longDate, placeLine, type Entry } from '../lib/data'

/** The full record for one tile, in a dialog over the grid. */
export function Detail({ entry: e, onClose }: { entry: Entry; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className="detail"
      onClose={onClose}
      onClick={(ev) => {
        if (ev.target === ref.current) onClose()
      }}
    >
      <button type="button" className="detail-close" onClick={onClose} aria-label="Close">
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>

      {e.kind === 'day' ? (
        <div className="detail-body">
          <p className="detail-kicker">Day {dayNumber(e.date).toLocaleString('en-GB')} in office</p>
          <h2 className="detail-title">{longDate(e.date)}</h2>
          <p className="detail-lede">
            {placeLine(e) ? `He was in ${placeLine(e)}.` : 'Where he was this day is not yet recorded here.'} No
            published source we have found says where or what he ate.
          </p>
          {e.note && <p>{e.note}</p>}
        </div>
      ) : (
        <>
          {e.image && (
            <figure className="detail-photo">
              <img src={photoSrc(e.image)} alt={`${e.venue}, ${placeLine(e)}`} />
              <figcaption>
                {e.image.shows === 'visit' && 'From the same visit, not the meal itself. '}
                {e.image.shows === 'venue' && 'The venue, not the meal itself. '}
                <a href={e.image.page} target="_blank" rel="noreferrer">
                  {e.image.credit}
                </a>
              </figcaption>
            </figure>
          )}
          <div className="detail-body">
            <p className={`detail-kicker meal-tag meal-${e.meal}`}>
              <span className="dot" aria-hidden="true" />
              {MEAL_LABEL[e.meal]} · Day {dayNumber(e.date).toLocaleString('en-GB')}
            </p>
            <h2 className="detail-title">{e.venue}</h2>
            <p className="detail-lede">
              {e.dateConfidence === 'approximate' ? 'Around ' : ''}
              {longDate(e.date)}, {placeLine(e)}
            </p>
            <dl className="detail-facts">
              {e.ordered && (
                <div>
                  <dt>Ordered</dt>
                  <dd>{e.ordered}</dd>
                </div>
              )}
              {e.with.length > 0 && (
                <div>
                  <dt>With</dt>
                  <dd>{e.with.join(', ')}</dd>
                </div>
              )}
              <div>
                <dt>Can you go?</dt>
                <dd>
                  {ACCESS_LABEL[access(e)]}
                  {e.openNote && <span className="detail-aside"> {e.openNote}</span>}
                </dd>
              </div>
              <div>
                <dt>Kind of place</dt>
                <dd>{e.venueType.charAt(0).toUpperCase() + e.venueType.slice(1)}</dd>
              </div>
            </dl>
            {e.note && <p>{e.note}</p>}
            {e.sources.length > 0 && (
              <div className="detail-sources">
                <h3>Sources</h3>
                <ul>
                  {e.sources.map((s) => (
                    <li key={s.url}>
                      <a href={s.url} target="_blank" rel="noreferrer">
                        {s.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </>
      )}
    </dialog>
  )
}
