import { renderToString } from 'react-dom/server'
import { App } from './App'
import { birthdayMeal, birthdayTitle, CALENDAR, dayName } from './lib/birthday'
import { hasDish, isMenu, OPEN_PLACES, MEAL_BY_ID, onDay, wentTo, MEALS_ONLY, REPORTED, MEAL_LABEL, longDate, placeLine } from './lib/data'

/** The page at `url`, as HTML, for scripts/prerender.mjs. */
export const render = (url: string) => renderToString(<App url={url} />)

export { headlineText, headline } from './lib/dishes'
export { FACTS } from './lib/stats'
export { hasDish, isMenu, OPEN_PLACES, birthdayMeal, birthdayTitle, CALENDAR, dayName, MEAL_BY_ID, onDay, wentTo, MEALS_ONLY, REPORTED, MEAL_LABEL, longDate, placeLine }

export { GUIDES } from './lib/guides'
export { restaurants } from './lib/restaurants'
