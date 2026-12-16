import { renderToString } from 'react-dom/server'
import { App } from './App'
import { MEALS_ONLY, MEAL_LABEL, longDate, placeLine } from './lib/data'

/** The page at `url`, as HTML, for scripts/prerender.mjs. */
export const render = (url: string) => renderToString(<App url={url} />)

export { MEALS_ONLY, MEAL_LABEL, longDate, placeLine }
