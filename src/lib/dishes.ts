import DISHES from '../data/dishes.json'
import { hasDish, onDay, wentTo, type MealEntry } from './data'

/**
 * Short words for the food, written by hand in dishes.json, for headlines,
 * share pictures and link previews. `did` is something he did or had. `menu` is
 * what the event served, where nobody reported his own plate, so the headline
 * says menu and claims no more. `kitchen` is weaker still: what the place was
 * known for, where nobody reported that day's food at all.
 */
type Short = { tile?: string; did?: string; menu?: string; kitchen?: string }
const SHORT = DISHES as Record<string, Short>

/** Optional short dish name for a tile. The meal page keeps the full order. */
export const tileDish = (m: MealEntry) => SHORT[m.id]?.tile ?? m.ordered

/** The verb stays in ink; what follows it is the food, in red. */
const VERB = /^(was there for|was served|jumped the line for|walked to|stopped for|went to|handed round|joined|drank from|picked up|\S+)\s(.+)$/

/** "On 26 June, Obama had" + "a Jucy Lucy". The food is empty when there is none to name. */
export function headline(m: MealEntry, day: string): { lead: string; food: string } {
  const s = hasDish(m) ? SHORT[m.id] : undefined
  const on = onDay(m, day)
  // Nobody reported it, so the line never names food.
  if (m.likely) return { lead: `${on}, Obama ${wentTo(m)}`, food: '' }
  if (s?.menu) return { lead: `${on}, Obama's menu was`, food: s.menu }
  // His own habit, not the host's: what staff said he nearly always ate there.
  if (s?.kitchen && /^usually on the (road|plate)/i.test(m.ordered))
    return { lead: `${on}, Obama probably had`, food: s.kitchen }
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
