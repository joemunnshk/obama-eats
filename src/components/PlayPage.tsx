import { useEffect, useState } from 'react'
import { longDate, MEAL_LABEL, photoBadge, photoSrc, placeLine, plainVenue } from '../lib/data'
import { gameRound, gameToday, GUESSES, readPlayed, savePlayed, streak, type Played } from '../lib/game'
import { isPlainClick, mealPath, navigate } from '../lib/route'
import { Share } from './Share'

/** The daily game: one photo, six dishes, three guesses. */
export function PlayPage() {
  const [n] = useState(gameToday)
  const [played, setPlayed] = useState<Played>({})
  useEffect(() => setPlayed(readPlayed()), [])
  const { meal: e, answer, options } = gameRound(n)
  const guesses = played[n] ?? []
  const right = guesses.includes(answer)
  const over = right || guesses.length >= GUESSES
  const run = streak(played, n)
  const squares = guesses.map((g) => (g === answer ? '🟩' : '🟥')).join('')

  const guess = (o: string) => {
    if (over || guesses.includes(o)) return
    // Read again first: the page may be open in another tab.
    const next = { ...readPlayed(), [n]: [...guesses, o] }
    savePlayed(next)
    setPlayed(next)
  }
  const left = GUESSES - guesses.length

  return (
    <article className="meal-page play-page">
      <p className="detail-kicker">Daily game, number {n}</p>
      <h1 className="meal-title">What did Obama order?</h1>
      <p className="detail-lede">
        {MEAL_LABEL[e.meal]} in {placeLine(e)}, {longDate(e.date)}
      </p>
      <figure className="meal-photo play-photo">
        {/* The words that go with the photo would give it away. */}
        <img src={photoSrc(e.image!)} alt={over ? `${e.venue}, ${placeLine(e)}` : 'The photo for today’s meal'} />
        <figcaption>{over ? e.image!.credit : (photoBadge(e.image) ?? 'Photo credit shown with the answer')}</figcaption>
      </figure>

      <div className="play-status" role="status">
        {!over && guesses.length === 0 && <p>Pick a dish. You have {GUESSES} guesses.</p>}
        {!over && guesses.length === 1 && <p>Not that. It was at {plainVenue(e)}. {left} guesses left.</p>}
        {!over && guesses.length === 2 && <p>Not that either. One guess left.</p>}
        {over && (
          <p className="play-result">
            {right ? ['Got it in one.', 'Got it in two.', 'Got it on the last guess.'][guesses.length - 1] : `The answer: ${answer.charAt(0).toLowerCase()}${answer.slice(1)}.`}
          </p>
        )}
      </div>

      <div className="play-options" role="group" aria-label="Dishes">
        {options.map((o) => {
          const wrong = guesses.includes(o) && o !== answer
          const good = over && o === answer
          return (
            <button key={o} type="button" className={`play-option${wrong ? ' is-wrong' : ''}${good ? ' is-right' : ''}`} disabled={over || wrong} onClick={() => guess(o)}>
              <span>{o}</span>
              {wrong && <span className="play-mark">No</span>}
              {good && <span className="play-mark">Yes</span>}
            </button>
          )
        })}
      </div>

      {over && (
        <div className="play-over">
          <p className="meal-note">
            {plainVenue(e)}: {e.ordered}
          </p>
          <div className="actions">
            <Share label="Share your score" text={`What did Obama order? #${n} ${squares}`} path="/play/" />
            <a
              className="btn"
              href={mealPath(e.id)}
              onClick={(ev) => {
                if (!isPlainClick(ev)) return
                ev.preventDefault()
                navigate(mealPath(e.id))
                window.scrollTo(0, 0)
              }}
            >
              See the meal
            </a>
          </div>
          <p className="play-next">
            {run > 1 ? `${run} days in a row. ` : ''}A new one tomorrow.
          </p>
        </div>
      )}
    </article>
  )
}
