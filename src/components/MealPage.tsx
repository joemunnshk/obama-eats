import { restaurantClick } from '../lib/events'
import { Contribution } from './Contribution'
import { Sources } from './Sources'
import { restaurantFor } from '../lib/restaurants'
import { Fragment, useEffect } from 'react'
import { BirthdayPicker } from './BirthdayPicker'
import { SaveImage } from './SaveImage'
import { Share } from './Share'
import { ShuffleIcon } from './Icons'
import { Tile } from './Tile'
import { placeKey, toggleBeen, useBeen } from '../lib/been'
import { ACCESS_LABEL, access, foodTier, isMenu, MEAL_LABEL, MEALS_ONLY, moreLike, OPEN_PLACES, photoAlt, photoCaption, photoSrc, dayNumber, longDate, placeLine, shortDate, type MealEntry } from '../lib/data'
import { headline, headlineText } from '../lib/dishes'
import { isPlainClick, mealPath, navigate } from '../lib/route'
import { EMAIL, SITE } from '../lib/site'
import { MealNote, SaveButton } from './Saved'
import { BrowseLink } from './BrowseLink'
import { mapsUrl } from '../lib/location'

import { visits } from '../lib/visits'
import { DIRECTORY } from '../lib/guides'
import { GuideLink } from './Guides'

/**
 * One meal's own page. Everything known about it, then the way out: the
 * other times he ate at the same place, and the meals either side of it.
 */
export function MealPage({ meal: e, onBack, onRandom }: { meal: MealEntry; onBack: () => void; onRandom: () => void }) {
  const i = MEALS_ONLY.indexOf(e)
  const prev = MEALS_ONLY[i - 1]
  const next = MEALS_ONLY[i + 1]
  const samePlace = MEALS_ONLY.filter((m) => m !== e && m.venue === e.venue && m.city === e.city)
  const sameDay = MEALS_ONLY.filter((m) => m !== e && m.date === e.date)
  const a = access(e)
  const restaurant = restaurantFor(e)
  const visit = visits[placeKey(e)]
  const guide = DIRECTORY.find(g => g.city && g.meals[0].city === e.city && g.meals[0].region === e.region && g.meals[0].country === e.country)
    ?? DIRECTORY.find(g=>g.region && g.meals.some(m=>placeKey(m)===placeKey(e)))
    ?? DIRECTORY.find(g => g.world && g.title === e.country)
    ?? DIRECTORY.find(g => g.world && g.meals.includes(e))
  /** "26 June 2014" */
  const day = longDate(e.date).replace(/^\S+ /, '')
  useEffect(() => {
    const step = (ev: KeyboardEvent) => {
      if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey || ev.isComposing ||
          (ev.target as HTMLElement).closest('input, textarea, select, [contenteditable], [role="slider"], [role="dialog"]')) return
      const target = ev.key === 'ArrowLeft' ? prev : ev.key === 'ArrowRight' ? next : null
      if (!target) return
      ev.preventDefault()
      navigate(mealPath(target.id))
      window.scrollTo(0, 0)
    }
    window.addEventListener('keydown', step)
    return () => window.removeEventListener('keydown', step)
  }, [prev, next])

  return (
    <article className="meal-page">
      <nav className="crumbs">
        <a
          href="/"
          onClick={(ev) => {
            if (!isPlainClick(ev)) return
            ev.preventDefault()
            onBack()
          }}
        >
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          All meals
        </a>
        <button type="button" className="random" title="A random place you can still eat at" onClick={onRandom}>
          <ShuffleIcon />
          Random
        </button>
      </nav>

      <div className="meal-layout">
        <div className="meal-main">
          <p className={`detail-kicker meal-tag meal-${e.meal}`}>
            <span className="dot" aria-hidden="true" />
            {e.likely ? `Likely ${e.meal}` : MEAL_LABEL[e.meal]} · Day {dayNumber(e.date).toLocaleString('en-GB')} in office
          </p>
          <h1 className="meal-title">{e.venue}</h1>
          <p className="detail-lede">
            {e.dateConfidence === 'approximate' ? 'Around ' : ''}
            {longDate(e.date)}, <BrowseLink filters={{ country: e.country, city: e.city, ...(e.country === 'United States' ? { state: e.region } : {}) }}>{placeLine(e)}</BrowseLink>
          </p>
          {restaurant && <p><GuideLink path={restaurant.path}>Restaurant, photos &amp; all visits</GuideLink></p>}
          {guide && <GuideLink path={guide.path}>Explore the {guide.city || guide.title} food guide</GuideLink>}
          <Dish meal={e} />

          {e.image && (
            <figure className="meal-photo">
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

          <dl className="detail-facts">
            {!e.ordered && (
              <div>
                <dt>{isMenu(e) ? 'Menu' : 'Ordered'}</dt>
                <dd>
                  <span className="detail-aside">Not reported.</span>
                </dd>
              </div>
            )}
            {e.with.length > 0 && (
              <div>
                <dt>With</dt>
                <dd>{e.with.map((person, i) => (
                  <Fragment key={i}>{i > 0 && ', '}<BrowseLink filters={{ q: person }}>{person}</BrowseLink></Fragment>
                ))}</dd>
              </div>
            )}
            <div>
              <dt>Can you go?</dt>
              <dd>
                {ACCESS_LABEL[a]}
                {e.openNote && <span className="detail-aside"> {e.openNote}</span>}
                {a === 'open' && (
                  <>
                    {visit && <p>{visit.address} · <a onClick={() => restaurantClick(e, 'website')} href={visit.url} target="_blank" rel="noreferrer">{visit.walkIn ? 'Website' : 'Website & reservations'}</a><br/><small>Website checked {visit.checked}</small></p>}
                    {' '}
                    <a onClick={() => restaurantClick(e, 'map')} href={mapsUrl(e)} target="_blank" rel="noreferrer">
                      Find it on a map
                    </a> · <a onClick={() => restaurantClick(e, 'directions')} href={mapsUrl(e,true)} target="_blank" rel="noreferrer">Directions</a>
                  </>
                )}
                {(a === 'open' || a === 'public') && <p><a href={`mailto:${EMAIL}?subject=${encodeURIComponent('Report a closure: ' + e.venue)}&body=${encodeURIComponent(SITE + mealPath(e.id) + '\nDetails: ')}`}>Report a closure</a></p>}
              </dd>
            </div>
            <div>
              <dt>Kind of place</dt>
              <dd><BrowseLink filters={{ venue: e.venueType }}>{e.venueType.charAt(0).toUpperCase() + e.venueType.slice(1)}</BrowseLink></dd>
            </div>
          </dl>

          {e.note && <p className="meal-note">{e.note}</p>}

          <div className="actions">
            <Share label="Share this meal" text={`${headlineText(e, day)}.`} path={mealPath(e.id)} />
            <SaveImage name={`obama-eats-${e.id}`} photo={e.image ? photoSrc(e.image) : undefined} credit={e.image?.credit} kicker={`${e.venue}, ${placeLine(e)}`} {...headline(e, day)} />
            <SaveButton meal={e} />
            {a === 'open' && <BeenButton meal={e} />}
          </div>

          <MealNote key={e.id} meal={e} />
          <Sources key={e.id} meal={e}/>
          <Contribution meal={e} />
          <section className="more">
            <h2>More like this</h2>
            <div className="more-grid">
              {moreLike(e).map((m) => (
                <Tile
                  key={m.id}
                  entry={m}
                  onOpen={() => {
                    navigate(mealPath(m.id))
                    window.scrollTo(0, 0)
                  }}
                />
              ))}
            </div>
            <button type="button" className="btn" onClick={onRandom}>
              <ShuffleIcon />
              Take me somewhere random
            </button>
          </section>
        </div>

        <aside className="meal-side">
          <BirthdayPicker title="What did Obama eat on your birthday?" />
          {sameDay.length > 0 && <MiniList title="Same day" meals={sameDay} />}
          {samePlace.length > 0 && <MiniList title={`Other visits to ${e.venue}`} meals={samePlace} />}
          <nav className="pager" aria-label="Nearby meals">
            {prev && <MealLink meal={prev} label="Previous meal" />}
            {next && <MealLink meal={next} label="Next meal" />}
          </nav>
        </aside>
      </div>
    </article>
  )
}

/** Ticks a place off. The list lives in this browser only. */
export function BeenButton({ meal }: { meal: MealEntry }) {
  const been = useBeen()
  const on = been.has(placeKey(meal))
  return (
    <>
      <button type="button" className="btn been" aria-pressed={on} onClick={() => toggleBeen(placeKey(meal))}>
        {on ? "I've eaten here \u2713" : "I've eaten here"}
      </button>
      {on && (
        <p className="been-count" role="status">
          That's {been.size} of the {OPEN_PLACES} places still open.{' '}
          <a
            href="/been/"
            onClick={(ev) => {
              if (!isPlainClick(ev)) return
              ev.preventDefault()
              navigate('/been/')
              window.scrollTo(0, 0)
            }}
          >
            See your list and share your score
          </a>
        </p>
      )}
    </>
  )
}

/** The food, up where the reader is looking. Nothing when no source says. */
export function Dish({ meal: e }: { meal: MealEntry }) {
  if (!e.ordered) return null
  return (
    <p className="dish">
      {/* Some say "On the restaurant's menu" themselves. */}
      {!/^((on|usually on) the|planned menu)/i.test(e.ordered) && <span className="dish-label">{isMenu(e) ? 'On the menu' : foodTier(e) === 2 && access(e) === 'open' ? 'Order like Obama' : 'What he had'}</span>}
      {e.ordered}
    </p>
  )
}

export function MiniList({ title, meals }: { title: string; meals: MealEntry[] }) {
  return (
    <section className="mini">
      <h2>{title}</h2>
      <ul>
        {meals.map((m) => (
          <li key={m.id}>
            <MealLink meal={m} />
          </li>
        ))}
      </ul>
    </section>
  )
}

export function MealLink({ meal: m, label, dish = false }: { meal: MealEntry; label?: string; dish?: boolean }) {
  return (
    <a
      className="meal-link"
      href={mealPath(m.id)}
      onClick={(ev) => {
        if (!isPlainClick(ev)) return
        ev.preventDefault()
        navigate(mealPath(m.id))
        window.scrollTo(0, 0)
      }}
    >
      {label && <span className="meal-link-label">{label}</span>}
      <span className={`meal-tag meal-${m.meal}`}>
        <span className="dot" aria-hidden="true" />
        {MEAL_LABEL[m.meal]} · {shortDate(m.date)}
      </span>
      <span className="meal-link-name">{m.venue}</span>
      <span className="meal-link-place">{placeLine(m)}</span>
      {dish && m.ordered && <span className="tile-dish">{m.ordered}</span>}
    </a>
  )
}
