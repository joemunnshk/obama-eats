import DISHES from '../data/dishes.json'
import { CALENDAR } from './birthday'
import { hasDish, MEALS_ONLY, onDay, storyScore, wentTo, type MealEntry } from './data'

/**
 * Short words for the food, written by hand in dishes.json, for headlines,
 * share pictures and link previews. `did` is something he did or had. `menu` is
 * what the event served, where nobody reported his own plate, so the headline
 * says menu and claims no more. `kitchen` is weaker still: what the place was
 * known for, where nobody reported that day's food at all.
 */
type Short = { did?: string; menu?: string; kitchen?: string }
const SHORT = DISHES as Record<string, Short>

/** The verb stays in ink; what follows it is the food, in red. */
const VERB = /^(was there for|was served|jumped the line for|walked to|stopped for|went to|handed round|joined|drank from|picked up|\S+)\s(.+)$/

/** "On 26 June, Obama had" + "a Jucy Lucy". The food is empty when there is none to name. */
export function headline(m: MealEntry, day: string): { lead: string; food: string } {
  const s = hasDish(m) ? SHORT[m.id] : undefined
  const on = onDay(m, day)
  if (s?.menu) return { lead: `${on}, Obama's menu was`, food: s.menu }
  if (s?.kitchen) return { lead: `${on}, Obama ate where they ${/^(usually on|on the menu in)/i.test(m.ordered) ? 'usually served' : 'served'}`, food: s.kitchen }
  if (s?.did) {
    const [, verb, food] = s.did.match(VERB)!
    return { lead: `${on}, Obama ${verb}`, food }
  }
  return { lead: `${on}, Obama ${wentTo(m)}`, food: '' }
}

export const headlineText = (m: MealEntry, day: string) => {
  const { lead, food } = headline(m, day)
  return food ? `${lead} ${food}` : lead
}

const byDay = new Map<string, MealEntry[]>()
for (const m of MEALS_ONLY) {
  if (!hasDish(m) || !SHORT[m.id]) continue
  const k = m.date.slice(5)
  byDay.set(k, [...(byDay.get(k) ?? []), m])
}

/** For a day whose food nobody wrote down: the closest day, in any year, whose food somebody did. */
export function nearestDish(key: string): { meal: MealEntry; when: string } {
  const i = CALENDAR.indexOf(key)
  const at = (n: number) => byDay.get(CALENDAR[(n + CALENDAR.length) % CALENDAR.length]) ?? []
  for (let off = 1; off < CALENDAR.length; off++) {
    const before = at(i - off)
    const all = [...before, ...at(i + off)]
    if (!all.length) continue
    const meal = all.reduce((a, b) => (storyScore(b) > storyScore(a) ? b : a))
    const days = off === 1 ? 'One day' : `${['', '', 'Two', 'Three', 'Four', 'Five', 'Six'][off] ?? off} days`
    return { meal, when: `${days} ${before.includes(meal) ? 'earlier' : 'later'}` }
  }
  throw new Error(`no dish near ${key}`)
}
