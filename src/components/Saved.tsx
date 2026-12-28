import { Tile } from './Tile'
import { MEAL_BY_ID, type MealEntry } from '../lib/data'
import { mealPath, navigate } from '../lib/route'
import { BookmarkIcon } from '../app/icons'
import { toggleSaved, useSaved } from '../app/saved'
import { BrowseLink } from './BrowseLink'

export function SaveButton({ meal }: { meal: MealEntry }) {
  const on = useSaved().includes(meal.id)
  return (
    <button type="button" className="btn save" aria-pressed={on} onClick={() => toggleSaved(meal.id)}>
      <BookmarkIcon filled={on} />
      {on ? 'Saved' : 'Save'}
    </button>
  )
}

export function SavedPage() {
  const ids = useSaved()
  // A meal can be renamed or dropped in an update. Show the ones still here.
  const meals = ids.map((id) => MEAL_BY_ID.get(id)).filter((m): m is MealEntry => Boolean(m))
  return (
    <article className="meal-page">
      <h1 className="meal-title">Saved meals</h1>
      {meals.length === 0 ? (
        <p className="detail-lede">
          Nothing saved yet. Open a meal and tap Save to keep it here. Saved meals stay on this {__APP__ ? 'iPhone' : 'browser'}.
        </p>
      ) : (
        <>
          <p className="detail-lede"><BrowseLink filters={{ saved: '1' }} map>Show saved meals on the map</BrowseLink></p>
          <div className="more-grid saved-grid">
            {meals.map((m) => (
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
        </>
      )}
    </article>
  )
}
