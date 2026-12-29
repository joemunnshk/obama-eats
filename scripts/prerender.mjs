// Writes a real HTML file for the grid, the map and every meal.
//
// Why: the site is one page of JavaScript, so /meal/<id>/ had nothing behind
// it. Search engines saw an empty page and shared links showed no preview.
// This is what FRC does for its cards: each file is the app as built, with a
// head written for that page and the page already drawn inside, which the
// app then takes over on load.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
export const SITE = 'https://obamaeats.com'

const shell = readFileSync(join(dist, 'index.html'), 'utf8')
if (shell.includes('rel="canonical"')) throw new Error('dist/index.html is already prerendered. Run vite build first.')

// The app reads nothing from window while rendering but this stub keeps
// stray module-level reads honest.
globalThis.window ??= { location: { pathname: '/', search: '' } }

const { restaurants, GUIDES, render, headlineText, hasDish, isMenu, FACTS, birthdayMeal, birthdayTitle, CALENDAR, dayName, onDay, MEAL_BY_ID, wentTo, MEALS_ONLY, REPORTED, MEAL_LABEL, longDate, placeLine } = await import(
  pathToFileURL(join(root, 'dist-ssr/entry-server.js')).href
)

// Only accept known, public restaurant paths in the event counter.
writeFileSync(join(root, 'dist-ssr/restaurant-paths.js'), `export default ${JSON.stringify([...restaurants.keys()])}\n`)

const esc = (s) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function clip(s, n) {
  if (s.length <= n) return s
  const cut = s.slice(0, n)
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '') + '…'
}

const MEALWORD = { breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner', snack: 'a snack' }

/** One sentence for search results and link previews. */
function describe(m) {
  const what = m.venueType === 'state dinner' ? 'a state dinner' : MEALWORD[m.meal]
  const lead = `Barack Obama had ${what} at ${m.venue} in ${placeLine(m)} on ${longDate(m.date)}.`
  const food = m.ordered ? ` ${isMenu(m) ? 'The menu' : 'What he had'}: ${m.ordered}` : ` ${m.note}`
  return clip(lead + food, 160)
}

// `canonical` is for a page that is another page in a different order.
// `social` is the title on a shared link, where it says something the page title does not.
function head({ title, social = title, desc, path, canonical = path, image, imageAlt, wide }) {
  const url = SITE + path
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(desc)}" />`,
    `<link rel="canonical" href="${esc(SITE + canonical)}" />`,
    `<meta property="og:type" content="${path === '/' ? 'website' : 'article'}" />`,
    `<meta property="og:site_name" content="Obama Eats" />`,
    `<meta property="og:title" content="${esc(social)}" />`,
    `<meta property="og:description" content="${esc(desc)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    `<meta property="og:image:alt" content="${esc(imageAlt)}" />`,
    ...(wide ? [`<meta property="og:image:width" content="1200" />`, `<meta property="og:image:height" content="630" />`] : []),
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join('\n    ')
}

const SITE_CARD = { image: `${SITE}/cards/home.jpg`, imageAlt: 'What did Obama eat on your birthday? Obama Eats.', wide: true }

async function page(path, headHtml, draw = true) {
  const html = draw ? render(path) : ''
  if (draw && html.length < (path === "/404/" ? 200 : 1000)) throw new Error(`prerender: ${path} rendered almost nothing`)
  return shell
    .replace(/\s*<title>[^<]*<\/title>/, '')
    .replace(/\s*<meta name="description"[^>]*>/, '')
    // index.html carries the home page's preview tags for the dev server.
    // Each page writes its own, so the shell's go.
    .replace(/\s*<meta (?:property="og:|name="twitter:(?!site"))[^>]*>/g, '')
    .replace('<!--head-->', headHtml)
    .replace('<div id="root"></div>', `<div id="root" data-url="${esc(draw ? path : '')}">${html}</div>`)
}

function write(path, html) {
  const dir = join(dist, path)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), html)
}

const HOME_DESC = `Eat where Barack Obama ate as president. The restaurants, bars and food stands still open, plus every known meal from 2009 to 2017: ${REPORTED.length} of them, each with its sources.`

write('/', await page('/', head({ title: 'Obama Eats: every known meal of the Obama presidency', desc: HOME_DESC, path: '/', ...SITE_CARD })))
write('/map/', await page('/map/', head({ title: 'Map | Obama Eats', desc: 'Every known meal Barack Obama ate as president, on a map.', path: '/map/', ...SITE_CARD }), false))

write('/near/', await page('/near/', head({ title: 'Your nearest Obama meal | Obama Eats', desc: 'Find the closest place to you where Barack Obama ate as president and you still can.', path: '/near/', ...SITE_CARD }), false))

write('/play/', await page('/play/', head({ title: 'What did Obama order? The daily game | Obama Eats', social: 'What did Obama order?', desc: 'One photo, six dishes, three guesses. A new meal from the Obama presidency every day.', path: '/play/', ...SITE_CARD, image: `${SITE}/cards/play.jpg`, imageAlt: 'What did Obama order? The daily game.' }), false))

write('/saved/', await page('/saved/', head({ title: 'Saved meals | Obama Eats', desc: 'Meals you saved in this browser.', path: '/saved/', ...SITE_CARD })))
write('/been/', await page('/been/', head({ title: 'How many of Obama\u2019s places have you eaten at? | Obama Eats', social: 'How many of Obama\u2019s places have you eaten at?', desc: 'Every restaurant, bar and stand where Barack Obama ate as president that is still open. Tick off yours and share your score.', path: '/been/', ...SITE_CARD, image: `${SITE}/cards/been.jpg`, imageAlt: 'How many of Obama\u2019s places have you eaten at?' })))

write('/today/', await page('/today/', head({ title: 'On this day | Obama Eats', desc: 'What Barack Obama ate on this day as president. A new one every day.', path: '/today/', ...SITE_CARD }), false))

write('/book/', await page('/book/', head({ title: 'Coffee table book | Obama Eats', desc: 'Join the waitlist for an independent coffee table book about eight years of presidential meals.', path: '/book/', ...SITE_CARD })))
write('/privacy/', await page('/privacy/', head({ title: 'Privacy | Obama Eats', desc: 'What the Obama Eats website and iPhone app keep on your device, and what is sent elsewhere.', path: '/privacy/', ...SITE_CARD })))
write('/support/', await page('/support/', head({ title: 'Support | Obama Eats', desc: 'Help with the Obama Eats website and iPhone app, and how to send a correction.', path: '/support/', ...SITE_CARD })))

// A renamed venue changes its meal's id. Say so here, not by quietly
// dropping a meal from the top of the front page.
for (const id of JSON.parse(readFileSync(join(root, 'src/data/highlights.json'), 'utf8')))
  if (!MEAL_BY_ID.has(id)) throw new Error(`highlights.json names a meal that does not exist: ${id}`)

// One place, one answer: a visit left unmarked shows the wrong label.
const openness = new Map()
for (const m of MEALS_ONLY) {
  if (!['restaurant', 'bar', 'food stand'].includes(m.venueType)) continue
  const place = `${m.venue}, ${m.city}`
  if (openness.has(place) && openness.get(place) !== m.stillOpen) throw new Error(`stillOpen differs between visits to ${place}`)
  openness.set(place, m.stillOpen)
}

/** Pictures made by scripts/pictures.mjs, which runs next. */
const cardOf = (m, name = m.id) =>
  m.image?.local
    ? { image: `${SITE}/cards/${name}.jpg`, imageAlt: `${m.venue}, ${placeLine(m)}`, wide: true }
    : SITE_CARD

write('/timeline/', await page('/timeline/', head({ title: 'Presidential timeline | Obama Eats', desc: 'Browse eight years of reported meals by day.', path: '/timeline/', ...SITE_CARD }), false))
for (const {path,title,meals} of restaurants.values()) {
  write(path, await page(path, head({ title: title + ' | Obama Eats', desc: describe(meals[0]), path, ...cardOf(meals[0]) })))
}
const guides = [{ path: '/guides/', title: 'Guides & collections', intro: 'Explore Obama’s meals by continent, city, theme and international trip.' }, ...GUIDES]
for (const g of guides) {
  write(g.path, await page(g.path, head({ title: g.title + ' | Obama Eats', desc: g.intro, path: g.path, ...(g.meals?.length ? cardOf(g.meals[0]) : SITE_CARD) })))
}

const STATS_DESC = `${FACTS[0].n} burgers, 0 orders of broccoli, and the shave ice shop he went back to every Christmas: the recorded meals of the Obama presidency, counted.`
write('/stats/', await page('/stats/', head({ title: 'Obama\u2019s presidency, by what he ate | Obama Eats', desc: STATS_DESC, path: '/stats/', ...cardOf(FACTS[0].photo) })))
for (const f of FACTS) {
  const path = `/stats/${f.key}/`
  write(path, await page(path, head({ title: f.share.replace(/\.$/, ''), desc: f.body, path, canonical: '/stats/', ...(f.photo ? cardOf(f.photo) : SITE_CARD) })))
}

for (const day of CALENDAR) {
  const { meal } = birthdayMeal(day)
  const social = headlineText(meal, dayName(meal.date.slice(5)))
  const path = `/birthday/${day}/`
  const desc = clip(`${onDay(meal, `${dayName(meal.date.slice(5))} ${meal.date.slice(0, 4)}`)}, Obama ${wentTo(meal)} in ${placeLine(meal)}.${meal.ordered ? ` ${meal.ordered}` : ''}`, 120) + ' What did he eat on your birthday?'
  write(path, await page(path, head({ title: birthdayTitle(day), social, desc, path, ...cardOf(meal, `birthday-${day}`) })))
}

mkdirSync(join(dist,'records'),{recursive:true})
for (const year of new Set(MEALS_ONLY.map(m=>m.date.slice(0,4)))) {
  const rows = MEALS_ONLY.filter(m=>m.date.startsWith(year)).map(m=>[m.id,m.sources])
  writeFileSync(join(dist,'records',year+'.json'),JSON.stringify(Object.fromEntries(rows)))
}
for (const m of MEALS_ONLY) {
  const path = `/meal/${m.id}/`
  // Official meals are known by their occasion, not the room: "State dinner
  // for Chinese President Hu Jintao", not "The White House (East Room)".
  const occasion = (m.note.match(/^[^.]*\./)?.[0] ?? '').replace(/\.$/, '')
  const official = (m.venueType === 'state dinner' || m.venueType === 'official') && occasion.length > 0 && occasion.length <= 60
  const title = official
    ? `${occasion} (${m.date.slice(0, 4)}) | Obama Eats`
    : `${m.venue}, ${placeLine(m)} (${m.date.slice(0, 4)}) | Obama Eats`
  const img = cardOf(m)
  // The food, when there is short wording for it.
  const said = headlineText(m, longDate(m.date).replace(/^\S+ /, ''))
  const social = hasDish(m) ? said : title
  write(path, await page(path, head({ title, social, desc: describe(m), path, ...img })))
}

// A page for addresses that match nothing. Cloudflare Pages serves 404.html
// with a 404 status instead of handing every unknown address the home page.
write('/__404', await page('/404/', head({ title: 'Not found | Obama Eats', desc: HOME_DESC, path: '/', ...SITE_CARD })))
writeFileSync(join(dist, '404.html'), readFileSync(join(dist, '__404/index.html')))

const today = new Date().toISOString().slice(0, 10)
const urls = ['/', '/book/', '/timeline/', ...restaurants.keys(), ...guides.map(g => g.path), '/map/', '/near/', '/play/', '/been/', '/today/', '/stats/', ...CALENDAR.map((d) => `/birthday/${d}/`), ...MEALS_ONLY.map((m) => `/meal/${m.id}/`)]
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`)
    .join('\n')}\n</urlset>\n`,
)
console.log(`prerendered ${urls.length} pages`)

const assets = readdirSync(join(dist,'assets')).filter(name=>/\.(css|js)$/.test(name)).map(name=>'/assets/'+name)
const worker = join(dist,'sw.js')
writeFileSync(worker,'self.assets = '+JSON.stringify(assets)+';\n'+readFileSync(worker,'utf8').replace('__BUILD__',Date.now().toString()))
