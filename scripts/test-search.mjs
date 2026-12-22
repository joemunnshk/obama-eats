// Tests the search box: what it understands, and how it behaves on a computer
// and on a phone.
//
//   npm run build && node scripts/test-search.mjs [folder for pictures]
//
// Needs Google Chrome. Reads the built site in dist; nothing leaves this computer.
import { createServer } from 'node:http'
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer as vite } from 'vite'

const shots = process.argv[2]
if (shots) mkdirSync(shots, { recursive: true })
let failed = 0
const check = (name, ok, more = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more !== '' ? `  (${more})` : ''}`)
}

/* What it understands. */
const dev = await vite({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { MEALS_ONLY, plainVenue } = await dev.ssrLoadModule('/src/lib/data.ts')
const S = await dev.ssrLoadModule('/src/lib/search.ts')
const CUISINES = (await dev.ssrLoadModule('/src/data/cuisines.json')).default

/* The daily game and the birthday headlines, whose words are written by hand. */
{
  const G = await dev.ssrLoadModule('/src/lib/game.ts')
  const B = await dev.ssrLoadModule('/src/lib/birthday.ts')
  const D = await dev.ssrLoadModule('/src/lib/dishes.ts')
  const { MEAL_BY_ID, MEALS_ONLY: every, foodTier, randomOpenMeal, storyScore } = await dev.ssrLoadModule('/src/lib/data.ts')
  const games = (await dev.ssrLoadModule('/src/data/game.json')).default
  const short = (await dev.ssrLoadModule('/src/data/dishes.json')).default
  check('game and headlines name only meals that exist', [...games.map((g) => g.id), ...Object.keys(short)].every((id) => MEAL_BY_ID.has(id)))
  const days = Array.from({ length: 400 }, (_, i) => G.gameRound(i + 1))
  check('every game has a photo, six different dishes and its answer', days.every((d) => d.meal.image && new Set(d.options).size === 6 && d.options.includes(d.answer)))
  check('the game number follows the date', G.gameToday(new Date(2026, 11, 22, 23)) === 1 && G.gameToday(new Date(2027, 0, 1, 1)) === 11)
  const dry = B.CALENDAR.filter((k) => {
    const { meal } = B.birthdayMeal(k)
    return !D.headline(meal, 'x').food
  })
  check('every birthday leads to some food', dry.length === 0, dry.join(' '))
  check('a birthday never leads with weaker food than its other meals', B.CALENDAR.every((k) => { const b = B.birthdayMeal(k); return b.others.every((o) => foodTier(o) <= foodTier(b.meal)) }))
  check('random only lands on food known that day', Array.from({ length: 500 }, () => randomOpenMeal()).every((m) => foodTier(m) === 2))
  check('known food ranks above usual menus, and those above blanks', Math.min(...every.filter((m) => foodTier(m) === 2).map(storyScore)) > Math.max(...every.filter((m) => foodTier(m) === 1 && storyScore(m) < 900).map(storyScore)) && Math.min(...every.filter((m) => foodTier(m) === 1).map(storyScore)) > Math.max(...every.filter((m) => foodTier(m) === 0).map(storyScore)))
}
const find = (q) => MEALS_ONLY.filter((m) => S.matches(m, q))
const all = (q, test, least = 1) => {
  const got = find(q)
  const bad = got.find((m) => !test(m))
  check(`"${q}"`, got.length >= least && !bad, `${got.length} meals${bad ? `, wrongly ${bad.id}` : ''}`)
}
const inAsia = ['Japan', 'China', 'South Korea', 'Indonesia', 'Singapore', 'Malaysia', 'Philippines', 'Vietnam', 'Laos', 'Cambodia', 'Myanmar', 'Thailand', 'India', 'Afghanistan', 'Saudi Arabia', 'Israel', 'Palestinian Territories', 'Jordan', 'Turkey', 'Iraq']
all('asia', (m) => inAsia.includes(m.country), 54)
check('"asia" leaves out no meal in Asia', MEALS_ONLY.every((m) => !inAsia.includes(m.country) || S.matches(m, 'Asia')))
all('europe', (m) => !['United States', ...inAsia].includes(m.country), 50)
all('africa', (m) => ['Ghana', 'Senegal', 'South Africa', 'Tanzania', 'Kenya', 'Ethiopia', 'Egypt'].includes(m.country), 6)
all('new england', (m) => ['Massachusetts', 'Maine', 'Vermont', 'New Hampshire', 'Rhode Island', 'Connecticut'].includes(m.region), 30)
all('ny', (m) => m.region === 'New York', 20)
all('turkiye', (m) => m.country === 'Turkey' || /turkey/i.test(JSON.stringify(m)), 5)
all('britain', (m) => /United Kingdom/.test(JSON.stringify(m)), 5)
all('july 2012', (m) => m.date.startsWith('2012-07'), 5)
all('4 July', (m) => m.date.endsWith('07-04') || /fourth of july/i.test(m.note), 2)
all('July 4th', (m) => m.date.endsWith('07-04') || /fourth of july/i.test(m.note), 2)
all('2014-04-23', (m) => m.date === '2014-04-23')
all('biden burger', (m) => /biden/i.test(JSON.stringify(m)) && /burger/i.test(JSON.stringify(m)))
all('burger biden', (m) => /biden/i.test(JSON.stringify(m)) && /burger/i.test(JSON.stringify(m)))
check('either order finds the same', find('burger biden').length === find('biden burger').length)
check('donut is doughnut', find('donut').length > 0 && find('donut').length === find('doughnuts').length)
check('bbq is barbecue', find('bbq').length > 10 && find('bbq').length === find('barbeque').length)
all('5 guys', (m) => /five guys/i.test(m.venue + m.note))
all('japanese food', (m) => m.venueType !== 'state dinner', 3)
check('"hirosima" becomes hiroshima', S.search('hirosima').corrected === 'hiroshima')
check('"bidn" becomes biden', S.search('bidn').corrected === 'biden')
check('"iceland" is not corrected to ireland', find('iceland').length === 0 && !S.search('iceland').corrected)
check('every meal is found by its own place', MEALS_ONLY.every((m) => S.matches(m, m.venue)), MEALS_ONLY.filter((m) => !S.matches(m, m.venue)).slice(0, 3).map((m) => m.venue).join(' | '))
check('every city and country finds its meals', MEALS_ONLY.every((m) => (!m.city || S.matches(m, m.city)) && S.matches(m, m.country)), MEALS_ONLY.filter((m) => (m.city && !S.matches(m, m.city)) || !S.matches(m, m.country)).slice(0, 5).map((m) => `${m.city}, ${m.country}`).join(' | '))
const venues = new Set(MEALS_ONLY.flatMap((m) => [S.plain(plainVenue(m)), S.plain(m.venue.split(',')[0])]))
const lost = Object.values(CUISINES).flat().filter((v) => !venues.has(S.plain(v)))
check('every place in cuisines.json is on the site', lost.length === 0, lost.join(' | '))
await dev.close()

/* How it behaves. */
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const site = createServer((req, res) => {
  let file = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname))
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
  if (!existsSync(file)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
  createReadStream(file).pipe(res)
})
await new Promise((ok) => site.listen(0, '127.0.0.1', ok))
const at = `http://127.0.0.1:${site.address().port}`
const browser = await chromium.launch({ channel: 'chrome' })

async function run(name, box, options) {
  const ctx = await browser.newContext(options)
  await ctx.route((u) => u.origin !== at, (r) => r.abort())
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const snap = (what) => shots && page.screenshot({ path: join(shots, `${name}-${what}.png`) })
  const field = page.locator(`${box} input[type=search]`)
  const list = page.locator(`${box} .search-list`)
  const items = list.locator('li')
  await page.goto(at, { waitUntil: 'networkidle' })

  await field.click()
  check(`${name}: an empty box offers ideas`, (await items.count()) >= 5, (await items.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(', '))
  const seen = await list.boundingBox()
  const view = page.viewportSize()
  check(`${name}: the list is all on the screen`, seen.x >= 0 && seen.y >= 0 && seen.x + seen.width <= view.width && seen.y + seen.height <= view.height, JSON.stringify(seen))
  await snap('ideas')

  await field.fill('jap')
  check(`${name}: typing suggests Japan`, /Japan/.test(await items.first().innerText()), await items.first().innerText())
  await snap('typing')
  const said = Number((await items.first().locator('.search-list-n').innerText()).replace(/\D/g, ''))
  await field.press('ArrowDown')
  check(`${name}: the arrow keys choose`, (await items.first().getAttribute('aria-selected')) === 'true')
  await field.press('Enter')
  check(`${name}: Enter takes it`, (await field.inputValue()) === 'Japan' && !(await list.isVisible()))
  const shown = Number((await page.locator('.grid-count').innerText()).replace(/\D/g, ''))
  check(`${name}: and shows as many meals as it said`, shown === said, `${shown} of ${said}`)

  await field.fill('asi')
  await items.filter({ hasText: /^Asia/ }).first()[options?.hasTouch ? 'tap' : 'click']()
  check(`${name}: choosing one with the pointer`, (await field.inputValue()) === 'Asia' && !(await list.isVisible()))
  await snap('asia')

  await field.fill('burg')
  await field.press('Escape')
  check(`${name}: Escape closes the list and keeps the words`, !(await list.isVisible()) && (await field.inputValue()) === 'burg')

  await field.fill('hirosima')
  await field.press('Enter')
  check(`${name}: says how it read a misspelling`, /Showing results for hiroshima/.test(await page.locator('.search-note').innerText()))
  await snap('misspelt')

  await field.fill('Ben’s Chili Bowl')
  await field.press('Enter')
  check(`${name}: explains Ben's Chili Bowl`, /ten days before/.test(await page.locator('.empty').innerText()))
  await snap('bens')
  await page.locator('.chip-idea').first().click()
  check(`${name}: and offers something that works`, (await page.locator('.tile').count()) > 0)

  await field.fill('sushi paris')
  await field.press('Enter')
  check(`${name}: offers each half when nothing has both`, (await page.locator('.chip-idea').count()) === 2)
  await snap('nothing')
  check(`${name}: no errors`, errors.length === 0, errors.join(' | '))
  await ctx.close()
}
await Promise.all([
  run('desktop', '.field-search-desktop', { viewport: { width: 1280, height: 800 } }),
  run('phone', '.phone-dock', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }),
])
await browser.close()
site.close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
