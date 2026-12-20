import { birthdayMeal, dayName } from '../lib/birthday'
import { longDate, onDay, photoCaption, photoSrc, placeLine, wentTo } from '../lib/data'
import { birthdayPath, isPlainClick, mealPath, navigate } from '../lib/route'
import { BirthdayPicker } from './BirthdayPicker'
import { Dish, MiniList } from './MealPage'
import { Share } from './Share'

/** What he ate on one day of the year. Made to be sent to somebody. */
export function BirthdayPage({ day }: { day: string }) {
  const { meal: e, others, exact } = birthdayMeal(day)
  const name = dayName(day)
  const mealDay = dayName(e.date.slice(5))

  return (
    <article className="meal-page bday-page">
      <div className="bday-main">
        <h1 className="meal-title">
          {onDay(e, mealDay)}, Obama {wentTo(e)}
        </h1>
        {!exact && (
          <p className="bday-near">
            No meal is on record for {name} in any of his years in office. This is the closest one.
          </p>
        )}
        <p className="detail-lede">
          {e.dateConfidence === 'approximate' ? 'Around ' : ''}
          {longDate(e.date)}, {placeLine(e)}
        </p>
        <Dish meal={e} />
        {e.image && (
          <figure className="meal-photo">
            <img src={photoSrc(e.image)} alt={`${e.venue}, ${placeLine(e)}`} />
            <figcaption>
              {photoCaption(e.image)}
              {e.image.credit}
            </figcaption>
          </figure>
        )}
        {e.note && <p className="meal-note">{e.note}</p>}
        <div className="actions">
          <Share
            label="Send this to someone"
            text={`${onDay(e, mealDay)}, Obama ${wentTo(e)}. What did he eat on your birthday?`}
            path={birthdayPath(day)}
          />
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
            Sources and details
          </a>
        </div>
      </div>
      {others.length > 0 && <MiniList title={`Also on ${name}`} meals={others} />}
      <BirthdayPicker key={day} title="Now try a friend's birthday" />
    </article>
  )
}
