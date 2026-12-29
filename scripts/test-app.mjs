// Tests the app's web build, and that the website still behaves, at iPhone size.
//
//   npm run build && npm run build:app && node scripts/test-app.mjs [folder for pictures]
//
// Needs Google Chrome. Nothing here reaches the internet: every outside request
// is answered or refused by this script, and listed, so the test also shows what
// the app sends and when. It does not cover what only an iPhone can: iOS's own
// permission prompts, notifications arriving, the share sheet and safe areas.
import { createServer } from 'node:http'
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer as vite } from 'vite'

const shots = process.argv[2]
if (shots) mkdirSync(shots, { recursive: true })

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }

/** The app sends every path without an extension to index.html, as Capacitor does. */
function serve(dir, spa, unavailable = () => false) {
  const s = createServer((req, res) => {
    if (unavailable()) return res.writeHead(503).end()
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    let file = join(dir, path)
    if (spa && !extname(path)) file = join(dir, 'index.html')
    else if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
    if (!existsSync(file)) return res.writeHead(404).end()
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    createReadStream(file).pipe(res)
  })
  return new Promise((ok) => s.listen(0, '127.0.0.1', () => ok({ at: `http://127.0.0.1:${s.address().port}`, stop: () => s.close() })))
}

let failed = 0
const check = (name, ok, more = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more !== '' ? `  (${more})` : ''}`)
}

const TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const IPHONE = { viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'en-GB' }

const browser = await chromium.launch({ channel: 'chrome' })
const app = await serve('dist-app', true)
const web = await serve('dist', false)

/** A fresh phone. `offline` refuses everything outside the app. */
async function phone({ at = app.at, offline = false, location, options = IPHONE, notify = 'granted', tileRequests = [] } = {}) {
  const ctx = await browser.newContext({ ...options, ...(location ? { geolocation: location, permissions: ['geolocation'] } : {}) })
  const outside = []
  const errors = []
  await ctx.route((u) => u.origin !== at, async (route) => {
    const r = route.request()
    const u = new URL(r.url())
    outside.push(u.href)
    if (offline) return route.abort('internetdisconnected')
    if (u.hostname === 'tile.openstreetmap.org') {
      tileRequests.push(await r.allHeaders())
      return route.fulfill({ contentType: 'image/png', body: TILE })
    }
    if (u.pathname === '/app-config.json') return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: readFileSync('public/app-config.json') })
    if (u.hostname === 'nominatim.openstreetmap.org') return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify([{ lat: '53.8', lon: '-1.55', display_name: 'Leeds, England' }]) })
    return route.abort()
  })
  await ctx.addInitScript(
    ({ offline, notify }) => {
      if (offline) Object.defineProperty(navigator, 'onLine', { get: () => false })
      window.shared = []
      navigator.share = async (x) => void window.shared.push(x)
      navigator.canShare = () => true
      window.asked = 0
      const real = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation)
      navigator.geolocation.getCurrentPosition = (...a) => (window.asked++, real(...a))
      window.notes = 0
      window.Notification = class {
        static permission = notify === 'granted' ? 'granted' : 'default'
        static requestPermission = async () => (window.notes++, (window.Notification.permission = notify))
        addEventListener() {}
        close() {}
      }
    },
    { offline, notify },
  )
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/net::ERR|Failed to load resource/.test(m.text()) && errors.push(m.text()))
  const go = async (path) => {
    await page.goto(at + path)
    await page.waitForFunction(() => document.getElementById('root').childElementCount > 0)
  }
  const tab = (name) => page.locator('.tabs button', { hasText: name }).tap()
  const snap = (name) => (shots ? page.screenshot({ path: join(shots, `${name}.png`) }) : null)
  return { ctx, page, go, tab, snap, outside, errors, at }
}

// The rules for the day's meal, and the notifications built on them.
{
  const load = async (mode) => {
    const v = await vite({ mode, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', optimizeDeps: { noDiscovery: true } })
    return { v, birthday: await v.ssrLoadModule('/src/lib/birthday.ts'), daily: mode === 'app' ? await v.ssrLoadModule('/src/app/daily.ts') : null }
  }
  const [a, w] = await Promise.all([load('app'), load('production')])
  const days = a.birthday.CALENDAR
  const differ = days.filter((d) => a.birthday.birthdayMeal(d).meal.id !== w.birthday.birthdayMeal(d).meal.id)
  check('app and website pick the same meal for all 366 days', differ.length === 0, differ.join(' '))
  const from = new Date(2026, 11, 20, 12, 0)
  const set = a.daily.plan('09:00', from)
  check('sixty notifications, one a day, none in the past', set.length === 60 && set.every((x, i) => x.schedule.at > from && (!i || x.schedule.at.getDate() !== set[i - 1].schedule.at.getDate())))
  check('each opens its own day', set.every((x) => x.extra.path === `/birthday/${a.birthday.dayKey(x.schedule.at.getMonth() + 1, x.schedule.at.getDate())}/`))
  const all = days.map((d) => [d, a.daily.message(d)])
  const claim = days.filter((d) => /^No meal on record/.test(a.daily.message(d).title) && a.birthday.birthdayMeal(d).others.length)
  check('never says there is no meal on a day that has one', claim.length === 0, claim.length)
  check('every day has words to send', all.every(([, m]) => m.title && m.body.length > 20 && !/undefined|null/.test(m.title + m.body)))
  console.log('     days with no meal on the date:', days.filter((d) => !a.birthday.birthdayMeal(d).exact).length)
  for (const d of ['12-21', '06-26', '02-29', days.find((d) => !a.birthday.birthdayMeal(d).exact) ?? '01-20']) console.log('    ', d, JSON.stringify(a.daily.message(d)))
  await Promise.all([a.v.close(), w.v.close()])
}

const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

// A normal first run, every page.
async function firstRun() {
  const tiles = []
  const p = await phone({ tileRequests: tiles })
  await p.go('/')
  await p.page.waitForSelector('.tabs')
  await p.page.waitForLoadState('networkidle')
  check('opening the app sends nothing to anybody', p.outside.length === 0, p.outside.join(' '))
  check('the built-in typefaces load', await p.page.evaluate(() => document.fonts.check('900 20px "Merriweather Variable"') && document.fonts.check('16px "Public Sans Variable"')))
  await p.snap('1-meals')
  for (const [path, name] of [['/', 'meals'], ['/map/', 'map'], ['/near/', 'near'], ['/today/', 'today'], ['/saved/', 'saved'], ['/more/', 'more'], ['/stats/', 'stats'], ['/privacy/', 'privacy'], ['/support/', 'support'], ['/credits/', 'credits'], ['/birthday/02-29/', 'birthday'], ['/meal/2014-07-10-franklin-barbecue/', 'meal'], ['/meal/nothing/', 'missing']]) {
    await p.go(path)
    if (name !== 'missing') await p.page.waitForSelector('.tabs')
    if (name === 'map') await p.page.waitForSelector('.leaflet-tile-loaded')
    await p.page.evaluate(() => document.fonts.ready.then(() => true))
    await p.page.waitForLoadState('networkidle')
    const over = await overflow(p.page)
    const inside = await p.page.evaluate(() => [...document.querySelectorAll('a[href]')].filter((a) => new URL(a.href).origin !== location.origin && a.target !== '_blank' && a.protocol !== 'mailto:' && !a.closest('.footer, .leaflet-control-attribution')).map((a) => a.href))
    check(`${name}: fits the screen, outside links leave the app`, over <= 0 && inside.length === 0, over > 0 ? `${over}px too wide` : inside.join(' '))
    if (name === 'more' || name === 'support') check(`${name}: says it is unofficial and not a delivery service`, /not affiliated with or endorsed by Barack Obama.*not a food delivery service and is not connected to one\./s.test(await p.page.locator('#root').innerText()))
    if (name === 'privacy' || name === 'support') check(`${name}: shows the support email`, await p.page.locator('article a[href="mailto:support@obamaeats.com"]').first().isVisible())
    await p.snap(`page-${name}`)
  }
  check('nothing points readers to GitHub issues', (await p.page.locator('a[href*="github.com/joemunnshk"]').count()) === 0)
  check('map pictures are asked for without a referrer', tiles.length > 0 && tiles.every((h) => !h.referer), `${tiles.length} tiles`)
  check('only the map contacts anybody', p.outside.every((u) => /tile\.openstreetmap\.org|obamaeats\.com\/app-config\.json/.test(u)))

  // Routes and Back, without a reload.
  await p.go('/')
  await p.page.evaluate(() => (window.same = true))
  await p.page.locator('.tile').first().tap()
  await p.page.waitForSelector('.meal-page .save')
  await p.tab('Map')
  await p.page.waitForSelector('.map-dot')
  await p.page.evaluate(() => [...document.querySelectorAll('.map-dot:not(.cluster)')].sort((a, b) => a.offsetWidth - b.offsetWidth)[0].click())
  await p.page.locator('.leaflet-popup a[data-meal]').first().click()
  await p.page.waitForSelector('.meal-page .save')
  check('map circle opens its meal', /^\/meal\//.test(new URL(p.page.url()).pathname))
  await p.page.locator('.app-back').tap()
  await p.page.waitForSelector('.map-dot')
  check('Back returns to the map, with no reload', await p.page.evaluate(() => window.same === true))
  await p.tab('Today')
  await p.page.waitForSelector('.bday-page')
  check('tabs mark the page you are on', (await p.page.locator('.tabs [aria-current]').innerText()).trim() === 'Today')

  // Sharing.
  for (const path of ['/meal/2014-07-10-franklin-barbecue/', '/birthday/05-29/', '/stats/']) {
    await p.go(path)
    await p.page.locator('.actions .btn-main, .fact .btn-main').first().tap()
    await p.page.waitForFunction(() => window.shared.length > 0)
    const [x] = await p.page.evaluate(() => window.shared)
    check(`share from ${path}`, x.url.startsWith('https://obamaeats.com/') && existsSync(join('dist', new URL(x.url).pathname, 'index.html')), x.url)
  }
  check('no errors in a normal run', p.errors.length === 0, p.errors.join(' | '))
  await p.ctx.close()
}

async function offlineRun() {
  const p = await phone({ offline: true })
  await p.go('/')
  await p.page.waitForSelector('.tile img')
  await p.page.locator('.phone-dock input[type=search]').fill('burger')
  await p.page.waitForSelector('.grid-count', { state: 'attached' })
  check('offline: search', /^\d+ meals/.test(await p.page.locator('.grid-count').innerText()), await p.page.locator('.grid-count').innerText())
  await p.page.waitForFunction(() => [...document.querySelectorAll('.tile img')].slice(0, 4).every((i) => i.complete && i.naturalWidth > 0))
  check('offline: photos', true)
  await p.snap('offline-search')
  await p.page.locator('.tile').first().tap()
  await p.page.waitForFunction(() => document.querySelector('.meal-photo img')?.naturalWidth > 0)
  check('offline: a meal and its photo', true)
  await p.go('/map/')
  await p.page.waitForSelector('.map-offline')
  check('offline: the map says why it is blank', /internet connection/.test(await p.page.locator('.map-offline').innerText()))
  check('offline: the circles are still there', (await p.page.locator('.map-dot').count()) > 0)
  await p.snap('offline-map')
  await p.go('/near/')
  await p.page.locator('#near-place').fill('Chicago')
  await p.page.locator('.near-form button[type=submit]').tap()
  await p.page.waitForSelector('.near-list li')
  check('offline: a city he ate in still finds the nearest', /Chicago/.test(await p.page.locator('.near-list').innerText()))
  await p.page.locator('#near-place').fill('Leeds')
  await p.page.locator('.near-form button[type=submit]').tap()
  await p.page.waitForFunction(() => /offline/.test(document.querySelector('.near-note').textContent))
  check('offline: an unknown place says what to do', true)
  check('no errors offline', p.errors.length === 0, p.errors.join(' | '))
  await p.ctx.close()
}

async function savedRun() {
  const p = await phone()
  await p.go('/saved/')
  check('saved: says so when empty', /Nothing saved yet/.test(await p.page.locator('.meal-page .detail-lede').innerText()))
  for (const id of ['2014-07-10-franklin-barbecue', '2009-05-29-five-guys']) {
    await p.go(`/meal/${id}/`)
    await p.page.locator('.save').tap()
  }
  // iOS may empty localStorage. The second copy has to bring it back.
  await p.page.evaluate(() => localStorage.removeItem('oe:saved'))
  await p.go('/saved/')
  await p.page.waitForSelector('.saved-grid .tile')
  const names = await p.page.locator('.saved-grid .tile-name').allInnerTexts()
  check('saved: both kept after closing, newest first', names.length === 2 && /Five Guys/.test(names[0]), names.join(', '))
  await p.snap('saved')
  await p.page.locator('.saved-grid .tile').first().tap()
  await p.page.locator('.save[aria-pressed=true]').tap()
  await p.tab('Saved')
  await p.page.waitForFunction(() => document.querySelectorAll('.saved-grid .tile').length === 1)
  check('saved: can be taken off again', true)
  check('saved: nothing was sent', p.outside.length === 0, p.outside.join(' '))
  check('no errors in saved', p.errors.length === 0, p.errors.join(' | '))
  await p.ctx.close()
}

async function nearRun() {
  const no = await phone()
  await no.go('/near/')
  await no.page.waitForSelector('.near-form')
  await no.page.waitForTimeout(300)
  check('near: gives the reason before anything is asked', (await no.page.evaluate(() => window.asked)) === 0 && /It stays on your iPhone/.test(await no.page.locator('.near-form label').innerText()))
  await no.snap('near-first')
  check('first open: no location request', await no.page.evaluate(() => !localStorage.getItem('CapacitorStorage.oe:asked-location') && !window.asked))
  await no.page.locator('.near-row .btn', { hasText: 'Use my location' }).tap()
  await no.page.waitForFunction(() => /Location is off/.test(document.querySelector('.near-form label').textContent))
  check('near, refused: says how to carry on', true)
  await no.snap('near-refused')
  await no.page.locator('#near-place').fill('Leeds')
  await no.page.locator('.near-form button[type=submit]').tap()
  await no.page.getByText('Show closest places anyway').click()
  await no.page.waitForSelector('.near-list li')
  check('near, refused: typing a place still works', (await no.page.locator('.near-list li').count()) === 12)
  check('no errors when refused', no.errors.length === 0, no.errors.join(' | '))
  await no.ctx.close()

  const yes = await phone({ location: { latitude: 38.9, longitude: -77.03 } })
  await yes.go('/near/')
  await yes.page.waitForSelector('.near-list li')
  check('near, allowed: nearest first, and the location was not sent', /Washington/.test(await yes.page.locator('.near-list li').first().innerText()) && yes.outside.length === 0)
  check('near: directions open Apple Maps', await yes.page.locator('.near-list a[href^="https://maps.apple.com/?daddr="]').count() === 12)
  await yes.snap('near')
  await yes.ctx.close()
}

async function dailyRun() {
  const p = await phone()
  await p.go('/more/')
  const sw = p.page.locator('.daily [role=switch]')
  await sw.waitFor()
  check('daily: off at first, and iOS not asked', !(await sw.isChecked()) && (await p.page.evaluate(() => window.notes)) === 0)
  await sw.tap()
  await p.page.waitForSelector('.daily input[type=time]')
  await p.page.locator('.daily input[type=time]').fill('08:15')
  await p.page.waitForFunction(() => JSON.parse(localStorage.getItem('oe:daily')).time === '08:15')
  await p.snap('daily-on')
  await p.go('/more/')
  check('daily: kept after closing', await p.page.locator('.daily [role=switch]').isChecked())
  await p.page.locator('.daily [role=switch]').tap()
  await p.page.waitForFunction(() => JSON.parse(localStorage.getItem('oe:daily')).on === false)
  check('daily: turns off', true)
  check('no errors in daily', p.errors.length === 0, p.errors.join(' | '))
  await p.ctx.close()
  const no = await phone({ notify: 'denied' })
  await no.go('/more/')
  await no.page.locator('.daily [role=switch]').tap()
  await no.page.waitForFunction(() => /Notifications are off/.test(document.querySelector('.daily [role=status]').textContent))
  check('daily, refused: stays off and says how to change it', !(await no.page.locator('.daily [role=switch]').isChecked()))
  await no.ctx.close()
}

async function smallPhone() {
  const p = await phone({ options: { ...IPHONE, viewport: { width: 320, height: 568 } } })
  for (const path of ['/', '/more/', '/near/', '/meal/2014-07-10-franklin-barbecue/']) {
    await p.go(path)
    await p.page.waitForSelector('.tabs')
    const bad = await p.page.evaluate(() => [...document.querySelectorAll('.tabs button')].filter((b) => b.scrollWidth > b.clientWidth).length)
    check(`smallest iPhone: ${path}`, (await overflow(p.page)) <= 0 && bad === 0)
  }
  await p.snap('small')
  await p.ctx.close()
  // Chrome has no notch, so give the page an iPhone's margins and look at what they do.
  const n = await phone()
  for (const path of ['/', '/map/', '/more/']) {
    await n.go(path)
    await n.page.waitForSelector('.tabs')
    await n.page.evaluate(() => {
      document.documentElement.style.setProperty('--safe-top', '62px')
      document.documentElement.style.setProperty('--safe-bottom', '34px')
      window.scrollTo(0, 0)
    })
    const at = await n.page.evaluate(() => {
      const box = (q) => [...document.querySelectorAll(q)].find((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed')?.getBoundingClientRect()
      const tabs = [...document.querySelectorAll('.tabs button')].map((b) => b.getBoundingClientRect().bottom)
      const dock = box('.phone-dock')
      return { name: box('.wordmark').top, low: Math.max(...tabs), dock: dock?.height ? dock.bottom : 0, bar: box('.tabs').top, h: innerHeight }
    })
    check(`notch and home bar: ${path}`, at.name >= 62 && Math.round(at.low) <= at.h - 34 && at.dock <= at.bar + 1, JSON.stringify(at))
    await n.snap(`notch-${path.replaceAll('/', '') || 'meals'}`)
  }
  await n.ctx.close()
}

async function website() {
  for (const [size, options] of [['phone', IPHONE], ['desktop', { viewport: { width: 1280, height: 800 }, locale: 'en-GB' }]]) {
    const p = await phone({ at: web.at, options, location: { latitude: 51.5, longitude: -0.12 } })
    await p.go('/')
    check(`website, ${size}: no app tab bar`, (await p.page.locator('.tabs').count()) === 0)
    check(`website, ${size}: Hanoi leads the homepage`,
      await p.page.locator('.archive-grid .tile').first().getAttribute('href') === '/meal/2016-05-23-bun-cha-huong-lien/')
    await p.snap(`web-${size}`)
    if (size === 'desktop') {
      const photos = await p.page.locator('.archive-grid .tile-face').evaluateAll(async els => {
        await document.fonts.ready
        return els.slice(0, 4).map(el => el.getBoundingClientRect().top)
      })
      check('desktop opens with four photos just below the toolbar',
        photos.length === 4 && photos.every(y => y === photos[0] && y > 0 && y < 290))
    }
    await p.page.locator('.birthday-spotlight > button').click()
    const picker = p.page.locator('#birthday-form')
    await picker.locator('select').first().selectOption('2')
    await picker.locator('select').last().selectOption('29')
    await picker.getByText('Show me').click()
    await p.page.waitForURL('**/birthday/02-29/')
    await p.go('/')
    if (size === 'phone') {
      for (const viewport of [IPHONE.viewport, { width: 440, height: 800 }, { width: 320, height: 568 }]) {
        await p.page.setViewportSize(viewport)
        const fits = await p.page.evaluate(async () => {
          await document.fonts.ready
          const cards = [...document.querySelectorAll('.grid .tile-shell')].slice(0, 2).map(el => el.getBoundingClientRect())
          const dock = document.querySelector('.filters').getBoundingClientRect()
          return cards.length === 2 && cards[0].top === cards[1].top &&
            cards.every(card => card.height > 0 && card.top >= 0 && card.bottom <= dock.top) &&
            document.documentElement.scrollWidth <= innerWidth
        })
        const twoLines = await p.page.locator('.standfirst').evaluate(el =>
          Math.abs(el.getBoundingClientRect().height - 2 * parseFloat(getComputedStyle(el).lineHeight)) < 2)
        check('tagline stays on two lines at width ' + viewport.width, twoLines)
        check('first meal row clears toolbar at width ' + viewport.width, fits)
      }
      await p.page.setViewportSize(IPHONE.viewport)
    }
    const more = p.page.locator('.archive-nav button[aria-controls="explore-links"]')
    const shortcuts = p.page.locator('.more-shortcuts')
    check(`website, ${size}: More starts open`, await shortcuts.isVisible())
    await shortcuts.locator('a[href="/book/"]').click()
    await p.page.waitForSelector('.more-shortcuts a[href="/book/"][aria-current="page"]')
    check(`website, ${size}: Book keeps navigation and birthday`,
      await p.page.locator('.birthday-spotlight > button').isVisible() &&
      await p.page.locator('.archive-nav .meals-home').isVisible())
    await more.click()
    await p.page.goBack()
    await p.page.waitForSelector('.archive-nav .meals-home[aria-current="page"]')
    check(`website, ${size}: Back restores expanded More`, await shortcuts.isVisible())
    await p.page.goForward()
    await p.page.waitForURL('**/book/')
    await shortcuts.waitFor({ state: 'hidden' })
    check(`website, ${size}: Forward restores collapsed More`, await more.getAttribute('aria-expanded') === 'false')
    await p.page.goBack()
    await shortcuts.waitFor()
    check(`website, ${size}: More fits six shortcuts in one row`, await shortcuts.evaluate(nav => {
      const items = [...nav.children].map(el => el.getBoundingClientRect())
      return items.length === 6 && items.every(r => r.top === items[0].top && r.width >= 44 &&
        r.height >= 44 && r.left >= 0 && r.right <= innerWidth)
    }))
    const draft = p.page.locator('#add-meal a.btn-main[href^="mailto:"]')
    await shortcuts.getByRole('button', { name: 'Add meal' }).click()
    check(`website, ${size}: Add meal reveals email instructions`, await draft.isVisible())
    await more.click()
    await more.click()
    check(`website, ${size}: More reopens compactly`, await draft.isHidden())
    await more.click()
    await p.page.locator('.tile').first().click()
    await p.page.waitForSelector('.meal-page .actions')
    check(`website, ${size}: meal page`, (await p.page.locator('.app-back').count()) === 0)
    await p.page.locator('.save').click()
    await p.go('/saved/')
    await p.page.waitForSelector('.saved-grid .tile')
    check(`website, ${size}: saved meal survives reload`, await p.page.locator('.saved-grid .tile').count() === 1)
    if (size === 'desktop') {
      await p.page.locator('.backup summary').click()
      const download = p.page.waitForEvent('download')
      await p.page.getByText('Export lists', {exact:true}).click()
      const backup = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
      check('backup contains lists only', backup.saved.length === 1 && !backup.been.length && !backup.notes && !backup.recent)
    }
    await p.page.locator('a[href="/map/?saved=1"]').click()
    await p.page.waitForSelector('.leaflet-tile-loaded')
    check(`website, ${size}: only saved meal on map`, await p.page.locator('.map-dot').count() === 1)
    check(`website, ${size}: map, with no settings file asked for`, !p.outside.some((u) => u.includes('app-config')))
    await p.go('/near/')
    await p.page.waitForSelector('#near-place')
    check(`website, ${size}: waits for location opt-in`, (await p.page.evaluate(() => window.asked)) === 0)
    await p.page.locator('#near-place').fill('Chicago')
    await p.page.locator('.near-form button[type=submit]').click()
    await p.page.waitForSelector('.near-list li')
    check(`website, ${size}: finds Chicago locally`, !p.outside.some((url) => url.includes('nominatim')) && await p.page.locator('.near-list a[href*="/maps/dir/"]').count() > 0)
    await p.page.locator('.near-map-toggle').click()
    await p.page.waitForSelector('.map-dot')
    await p.page.locator('.near-list .meal-link').first().click()
    await p.page.waitForSelector('.meal-main')
    await p.page.goBack()
    await p.page.waitForSelector('.near-from')
    check('Near me retains the city and map on Back', await p.page.locator('.near-from').innerText().then(t => t.includes('Chicago')) && await p.page.locator('.near-map-toggle').getAttribute('aria-expanded') === 'true')
    await p.page.getByRole('button', { name: 'Use my location' }).click()
    await p.page.waitForFunction(() => !document.querySelector('.near-from'))
    check(`website, ${size}: location requested once`, (await p.page.evaluate(() => window.asked)) === 1)
    await p.go('/been/')
    await p.page.locator('.been-filters input').fill('Chicago')
    await p.page.locator('.been-group input').first().check()
    await p.page.locator('.been-filters select').selectOption('visited')
    check(`website, ${size}: visited places in Chicago`, await p.page.locator('.been-group li').count() === 1)
    if (size === 'desktop') {
      await p.go('/map/')
      await p.page.locator('.map-locate').click()
      await p.page.waitForSelector('.leaflet-overlay-pane path')
      await p.page.waitForSelector('.leaflet-tile-loaded[src*="/12/"]')
      await p.page.locator('.filters-toggle').click()
      await p.page.locator('.chip-breakfast').click()
      await p.page.waitForFunction(() => location.search.includes('meal=breakfast'))
      check('meal filter keeps local zoom', await p.page.locator('.leaflet-tile-loaded[src*="/12/"]').count() > 0)
      await p.go('/stats/')
      await p.page.evaluate(() => (window.same = true))
      await p.page.locator('a.rank-row[href*="state="]').first().click()
      await p.page.waitForSelector('.grid-count', { state: 'attached' })
      check('state link applies filters without reloading', p.page.url().includes('state=') && await p.page.evaluate(() => window.same === true))
      await p.page.keyboard.press('/')
      check('slash focuses search', await p.page.locator('.field-search input:focus').count() === 1)
      await p.page.keyboard.press('Escape')
      await p.page.locator('.tile').first().click()
      await p.page.waitForSelector('.meal-page .actions')
      const current = p.page.url()
      await p.page.keyboard.press('ArrowRight')
      check('arrow navigates to another meal', p.page.url() !== current)
      await p.page.locator('.meal-main .detail-lede a').click()
      await p.page.waitForSelector('.grid-count', { state: 'attached' })
      check('city link applies filters', p.page.url().includes('city='))
    }
    for (const path of ['/privacy/', '/support/']) {
      await p.go(path)
      check(`website, ${size}: ${path}`, (await overflow(p.page)) <= 0)
    }
    await p.snap(`web-${size}-support`)
    check(`website, ${size}: no errors`, p.errors.length === 0, p.errors.join(' | '))
    await p.ctx.close()
  }
}

async function planning() {
  const p = await phone({ options: { ...IPHONE, colorScheme: 'dark' } })
  const page = p.page
  await p.go('/guides/')
  await page.locator('a[href="/city/washington-dc/"]').click()
  await page.waitForSelector('.map-dot')
  check('city tour and progress', await page.locator('.tour li').count() === 3 && await page.locator('progress').getAttribute('max') === '24')
  check('guide fits phone', await overflow(page) <= 0)
  await page.locator('.tile-save').first().click()
  await page.waitForSelector('.map-dot b')
  await page.locator('.guides .tile').first().click()
  await page.locator('.meal-note-field textarea').fill('private test')
  const id = new URL(page.url()).pathname.split('/')[2]
  await page.locator('.been').click()
  await p.tab('Saved')
  await page.locator('.saved-grid .tile-save').click()
  await page.locator('.undo button').click()
  await page.waitForSelector('.saved-grid .tile')
  await page.getByText('Still to try', { exact: true }).click()
  check('visited stops excluded', await page.locator('.saved-grid .tile').count() === 0)
  await page.locator('.backup summary').click()
  await page.locator('.backup input').setInputFiles({ name:'lists.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify({version:1,saved:['2014-07-10-franklin-barbecue'],been:[]})) })
  await page.waitForSelector('.backup [role=status]:not(:empty)')
  check('import merges saved meals', await page.evaluate(() => JSON.parse(localStorage.getItem('oe:saved')).length === 2))
  await p.go('/saved/#meal=' + id)
  await page.getByText('Shared meals', {exact:true}).waitFor()
  check('shared list excludes notes and other meals', await page.locator('.saved-grid .tile').count() === 1 && !(await page.locator('article').innerText()).includes('private test'))
  await p.go('/meal/' + id + '/')
  check('private note survives reload', await page.locator('.meal-note-field textarea').inputValue() === 'private test')
  await p.go('/map/')
  await page.waitForSelector('.cluster')
  await page.locator('.area-stop .reset').first().click()
  await page.getByText('Search this area', {exact:true}).click()
  check('area results fit phone', await overflow(page) <= 0 && await page.locator('.area-stop').count() > 0)
  check('no errors planning', !p.errors.length, p.errors.join(' | '))
  await p.ctx.close()
}

async function discovery() {
  const p = await phone({at: web.at, options: {viewport:{width:1100,height:800}}})
  const page=p.page
  await p.go('/restaurant/valois-chicago/')
  check('restaurant history', await page.locator('.visit-row').count() >= 3)
  await page.locator('.been').click()
  await page.locator('.visit-photo input').setInputFiles({ name:'local.png', mimeType:'image/png', buffer:TILE })
  await page.waitForSelector('.visit-photo img')
  await page.reload()
  await page.waitForSelector('.visit-photo img')
  await page.getByText('Remove photo').click()
  await page.locator('.visit-row a').first().click()
  await page.waitForSelector('.detail-sources a')
  check('historic citations loaded on demand', await page.locator('.detail-sources a').count() > 0)
  await p.go('/timeline/')
  await page.getByText('Election night',{exact:true}).click()
  check('timeline jumps to 2012', await page.locator('.heat button').count() === 366)
  await p.go('/guides/')
  const sizes = await page.locator('.guide-index span').allTextContents()
  check('directory excludes small guides', sizes.length > 0 && sizes.every(s => parseInt(s.replaceAll(',', '')) > 3))
  await page.locator('a[href="/region/europe/"]').click()
  await page.locator('.world-filters select').last().selectOption('Paris')
  check('Paris meals are in Europe', await page.locator('.guides .tile').count() > 3)
  await page.getByLabel('Only places still open').check()
  check('Paris has three open stops', await page.locator('.guides .tile').count() === 3)
  await p.go('/region/asia/')
  check('Hanoi leads Asia', (await page.locator('.guides .tile').first().getAttribute('href')).includes('bun-cha-huong-lien'))
  await p.go('/region/canada/')
  check('Canada includes reported meals', await page.locator('.guides .tile').count() > 3)
  await p.go('/city/chicago/')
  await page.getByText('Plan my day').click()
  await page.locator('.planner').getByText('Later').first().click()
  await page.getByText('Save list',{exact:true}).click()
  await p.go('/saved/')
  await page.locator('.planner').getByText('Chicago',{exact:true}).click()
  check('named plan survives reload', await page.locator('.planner .visit-row').count() === 3)
  await p.go('/')
  await page.locator('.filters-toggle').click()
  await page.locator('.evidence summary').click()
  await page.getByLabel('Confirmed open',{exact:true}).check()
  await page.getByLabel('Order documented',{exact:true}).check()
  check('combinable evidence filters', new URL(page.url()).searchParams.getAll('show').length === 2)
  await page.emulateMedia({colorScheme:'dark'})
  await p.go('/')
  const theme = page.getByRole('button', {name:'Dark mode'})
  check('light by default on dark devices', await page.evaluate(()=>document.documentElement.dataset.theme === 'light'))
  await theme.click()
  await page.locator('.tile').first().click()
  await page.waitForSelector('.meal-page')
  await page.reload()
  await page.waitForSelector('.theme-button[aria-pressed=true]')
  check('dark choice survives navigation and reload', await page.evaluate(()=>document.documentElement.dataset.theme === 'dark'))
  await theme.click()
  await p.go('/')
  check('light choice persists', await page.evaluate(()=>document.documentElement.dataset.theme === 'light'))
  check('no discovery errors',!p.errors.length,p.errors.join(' | '))
  await p.ctx.close()
}

async function websiteOutage() {
  let down = false
  const server = await serve('dist', false, () => down)
  const p = await phone({ at: server.at, options: {} })
  try {
    await p.go('/')
    await p.page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await p.go('/restaurant/valois-chicago/')
    down = true
    await p.page.reload()
    await p.page.waitForSelector('.visit-row')
    check('cached restaurant survives server errors', (await p.page.title()).includes('Valois'))
    await p.go('/timeline/')
    await p.page.waitForSelector('.heat button')
    check('uncached route starts from offline shell', await p.page.locator('.heat button').count() === 346)
  } finally {
    await p.ctx.close()
    server.stop()
  }
}

const runs = { websiteOutage, discovery, planning, firstRun, offlineRun, savedRun, nearRun, dailyRun, smallPhone, website }
await Promise.all(
  Object.entries(runs).map(([name, run]) => run().catch((e) => check(name, false, String(e).split('\n').slice(0, 3).join(' ')))),
)
await browser.close()
app.stop()
web.stop()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
