import { birthdayMeal, dayName } from '../lib/birthday'
import { longDate, photoAlt, photoCaption, photoSrc, placeLine } from '../lib/data'
import { headline, headlineText } from '../lib/dishes'
import { birthdayPath, isPlainClick, mealPath, navigate } from '../lib/route'
import { BirthdayPicker } from './BirthdayPicker'
import { Dish, MiniList } from './MealPage'
import { MealAnchor } from './MealAnchor'
import { SaveImage } from './SaveImage'
import { Share } from './Share'

/** What he ate on one day of the year. Made to be sent to somebody. `today` is the same page at /today/. */
export function BirthdayPage({ day, today = false }: { day: string; today?: boolean }) {
  const { meal: e, others, exact } = birthdayMeal(day)
  const name = dayName(day)
  const mealDay = dayName(e.date.slice(5))
  const { lead, food } = headline(e, mealDay)

  return (
    <article className="meal-page bday-page">
      <div className="bday-main">
        {today && <p className="detail-kicker">On this day, {name}</p>}
        <h1 className="meal-title">
          {lead}
          {food && (
            <>
              {' '}
              <span className="food">{food}</span>
            </>
          )}
        </h1>
        {!exact && (
          <p className="bday-near">
            {others.length > 0
              ? `Nobody wrote down what he ate on ${name} in any of his years in office. This is the closest day we do know.`
              : `No meal is on record for ${name} in any of his years in office. This is the closest day we do know.`}
          </p>
        )}
        <p className="detail-lede">
          {e.dateConfidence === 'approximate' ? 'Around ' : ''}
          {longDate(e.date)}, {placeLine(e)}
        </p>
        <Dish meal={e} />
        {e.image && (
          <figure className="meal-photo">
            <img src={photoSrc(e.image)} alt={photoAlt(e, placeLine(e))} />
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
            text={today ? `${headlineText(e, longDate(e.date).replace(/^\S+ /, ''))}.` : `${headlineText(e, mealDay)}. What did he eat on your birthday?`}
            path={birthdayPath(day)}
          />
          <SaveImage
            name={`obama-eats-${day}`}
            photo={e.image ? photoSrc(e.image) : undefined}
            credit={e.image?.credit}
            kicker={longDate(e.date)}
            lead={lead}
            food={food}
            foot="What did he eat on your birthday?"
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
      <BirthdayPicker key={day} title={today ? 'What did Obama eat on your birthday?' : "Now try a friend's birthday"} />
    </article>
  )
}
