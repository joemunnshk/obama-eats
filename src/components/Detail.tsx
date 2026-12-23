import { useEffect, useRef } from 'react'
import { ACCESS_LABEL, access, isMenu, MEAL_LABEL, photoAlt, photoCaption, photoSrc, dayNumber, longDate, placeLine, type Entry } from '../lib/data'

/** The full record for one tile, in a dialog over the grid. */
export function Detail({ entry: e, onClose, scrollY }: { entry: Entry; onClose: () => void; scrollY: number }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current!
    const y = scrollY
    // Freeze the page where the reader was. Opening the dialog would otherwise
    // scroll the list back to the top, and Back could not put it back.
    const body = document.body
    const prev = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
    }
    body.style.position = 'fixed'
    body.style.top = `-${y}px`
    body.style.left = '0'
    body.style.right = '0'
    body.style.width = '100%'
    // Escape closes the dialog and fires close. A close from unmount can be
    // delivered after the next open (React's dev remount), so ignore events
    // that arrive before this open has settled.
    let ready = false
    const onDialogClose = () => {
      if (!ready) return
      onClose()
    }
    d.addEventListener('close', onDialogClose)
    if (!d.open) d.showModal()
    const arm = window.setTimeout(() => {
      ready = true
    }, 0)
    return () => {
      window.clearTimeout(arm)
      ready = false
      d.removeEventListener('close', onDialogClose)
      d.close()
      body.style.position = prev.position
      body.style.top = prev.top
      body.style.left = prev.left
      body.style.right = prev.right
      body.style.width = prev.width
      window.scrollTo(0, y)
    }
  }, [onClose, scrollY])

  const where = e.kind === 'day' ? placeLine(e) : ''
  const wherePhrase = where === 'United States' ? 'the United States' : where

  return (
    <dialog
      ref={ref}
      className="detail"
      aria-labelledby="detail-title"
      onClick={(ev) => {
        if (ev.target === ref.current) onClose()
      }}
    >
      <button type="button" className="detail-close" onClick={onClose} aria-label="Close">
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      <div className="detail-scroll">
      {e.kind === 'day' ? (
        <div className="detail-body">
          <p className="detail-kicker">Day {dayNumber(e.date).toLocaleString('en-GB')} in office</p>
          <h2 className="detail-title" id="detail-title">{longDate(e.date)}</h2>
          <p className="detail-lede">
            {where ? `He was in ${wherePhrase}.` : 'Where he was this day is not yet recorded here.'} No published
            source we have found says where or what he ate.
          </p>
          {e.note && <p>{e.note}</p>}
          {e.country === 'United States' && (
            <p>
              When he was home in Washington he tried to be at the family dinner table by 6.30pm, so dinner upstairs at the White House is a fair guess.{' '}
              <a href="https://www.obama.org/about/administration/life-at-the-white-house/" target="_blank" rel="noreferrer">
                Obama Foundation: Life at the White House
              </a>
            </p>
          )}
        </div>
      ) : (
        <>
          {e.image && (
            <figure className="detail-photo">
              <img
                src={photoSrc(e.image)}
                alt={photoAlt(e, placeLine(e))}
              />
              <figcaption>
                {photoCaption(e.image)}
                {e.image.page ? (
                  <a href={e.image.page} target="_blank" rel="noreferrer">
                    {e.image.credit}
                  </a>
                ) : (
                  e.image.credit
                )}
              </figcaption>
            </figure>
          )}
          <div className="detail-body">
            <p className={`detail-kicker meal-tag meal-${e.meal}`}>
              <span className="dot" aria-hidden="true" />
              {e.likely ? `Likely ${e.meal}` : MEAL_LABEL[e.meal]} · Day {dayNumber(e.date).toLocaleString('en-GB')}
            </p>
            <h2 className="detail-title" id="detail-title">{e.venue}</h2>
            <p className="detail-lede">
              {e.dateConfidence === 'approximate' ? 'Around ' : ''}
              {longDate(e.date)}, {placeLine(e)}
            </p>
            <dl className="detail-facts">
              {e.ordered && (
                <div>
                  <dt>{isMenu(e) ? 'Menu' : 'Ordered'}</dt>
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
      </div>
    </dialog>
  )
}
