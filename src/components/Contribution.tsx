import { EMAIL, SITE } from '../lib/site'
import { mealPath } from '../lib/route'
import type { MealEntry } from '../lib/data'

export function Contribution({ meal, date = meal?.date, expanded = false, inline = false }: {
  meal?: MealEntry
  date?: string
  expanded?: boolean
  inline?: boolean
}) {
  const subject = ['Obama Eats', meal ? 'Correction' : 'Missing meal', date, meal?.venue].filter(Boolean).join(' · ')
  const body = [
    ...(meal ? ['Entry: ' + SITE + mealPath(meal.id)] : []),
    'Date: ' + (date ?? ''),
    'Venue and city: ' + (meal ? [meal.venue, meal.city].filter(Boolean).join(', ') : ''),
    meal ? 'What should change: ' : 'Meal and what Obama ate (if known): ',
    'Published source link: ',
    'Relevant quote, page or timestamp (optional): ',
  ].join('\r\n')
  const href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`

  const instructions = (
    <div>
      <p>
        {meal ? 'Tell us what to change or add.' : 'Include the date, venue, city and what Obama ate, if known.'}{' '}
        Link to a published source such as a news story, press pool report or official photo.
        A short quote or timestamp helps us find the detail.
      </p>
      <p>We check each tip by hand before updating the archive.</p>
      <a className="btn btn-main" href={href}>Open email draft</a>
      <span>Or write to <a href={`mailto:${EMAIL}`}>{EMAIL}</a></span>
    </div>
  )
  if (inline) return <div className="contribution">{instructions}</div>
  return (
    <details className="contribution" open={expanded}>
      <summary>{meal ? 'Suggest a correction or add a source' : 'Know about a missing meal?'}</summary>
      {instructions}
    </details>
  )
}
