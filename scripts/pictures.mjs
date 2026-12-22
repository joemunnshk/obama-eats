// Makes the pictures the website needs after `vite build`:
//
//   dist/thumbs/  a small copy of every photo, for the grid
//   dist/cards/   the picture a link shows when it is shared, one for each meal
//                 and birthday, with the photo, the date and the food
//
// Letters are drawn as shapes from the site's own typefaces, so a card is the
// same on any computer, with no fonts installed. Finished pictures are kept in
// node_modules/.cache and made again only when something in them changes.
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as fontkit from 'fontkit'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const cache = join(root, 'node_modules/.cache/pictures')
for (const d of [cache, join(dist, 'thumbs'), join(dist, 'cards')]) mkdirSync(d, { recursive: true })

globalThis.window ??= { location: { pathname: '/', search: '' } }
const { birthdayMeal, CALENDAR, dayName, hasDish, headline, longDate, MEALS_ONLY, nearestDish, OPEN_PLACES, placeLine } = await import(
  pathToFileURL(join(root, 'dist-ssr/entry-server.js')).href
)

/* Type. Each face is split into files by alphabet; a letter comes from the first that has it. */
const face = (family, wght, style = 'normal') =>
  ['latin', 'latin-ext', 'vietnamese'].map((a) =>
    fontkit.openSync(join(root, `node_modules/@fontsource-variable/${family}/files/${family}-${a}-wght-${style}.woff2`)).getVariation({ wght }),
  )
const BLACK = face('merriweather', 900)
const ITALIC = face('merriweather', 700, 'italic')
const SANS = face('public-sans', 600)
const PLAIN = face('public-sans', 400)

const shapes = new Map()
/** Shapes and width of a run of text, at 1 unit per em. */
function run(fonts, text) {
  const key = `${fonts === BLACK ? 'b' : fonts === ITALIC ? 'i' : fonts === SANS ? 's' : 'p'}${text}`
  if (shapes.has(key)) return shapes.get(key)
  let x = 0
  const parts = []
  // Neighbours from one file are laid out together, which keeps the kerning.
  let at = 0
  const chars = [...text.normalize('NFC')]
  const fontOf = (c) => fonts.find((f) => f.hasGlyphForCodePoint(c.codePointAt(0))) ?? fonts[0]
  while (at < chars.length) {
    const f = fontOf(chars[at])
    let end = at + 1
    while (end < chars.length && fontOf(chars[end]) === f) end++
    const laid = f.layout(chars.slice(at, end).join(''))
    laid.glyphs.forEach((g, i) => {
      const p = laid.positions[i]
      const d = g.path.toSVG()
      if (d) parts.push({ d, x: x + p.xOffset / f.unitsPerEm, k: 1 / f.unitsPerEm })
      x += p.xAdvance / f.unitsPerEm
    })
    at = end
  }
  const out = { parts, width: x }
  shapes.set(key, out)
  return out
}
const width = (fonts, text, size) => run(fonts, text).width * size
const type = (fonts, text, size, x, y, fill) =>
  `<g fill="${fill}">${run(fonts, text)
    .parts.map((p) => `<path transform="translate(${(x + p.x * size).toFixed(2)} ${y.toFixed(2)}) scale(${(p.k * size).toFixed(6)} ${(-p.k * size).toFixed(6)})" d="${p.d}"/>`)
    .join('')}</g>`

function wrap(fonts, words, size, room) {
  const lines = [[]]
  let used = 0
  const space = width(fonts, ' ', size)
  for (const w of words) {
    const wide = width(fonts, w.t, size)
    if (used && used + space + wide > room) {
      lines.push([])
      used = 0
    }
    lines[lines.length - 1].push(w)
    used += (used ? space : 0) + wide
  }
  return lines
}
const clip = (fonts, text, size, room) => {
  let t = text
  while (width(fonts, t, size) > room) t = `${t.slice(0, -2).trimEnd()}…`
  return t
}

const INK = '#14213d'
const RED = '#b3261e'
const SOFT = '#4a5468'
const PHOTO = 690
const LEFT = PHOTO + 40
const ROOM = 1200 - LEFT - 34

/** One card, 1200 by 630: photo on the left, words on the right. */
function words({ kicker, lead, food, foot, credit }) {
  const all = [...lead.split(' ').map((t) => ({ t, c: INK })), ...food.split(' ').filter(Boolean).map((t) => ({ t, c: RED }))]
  let size = 56
  let lines
  for (; size > 30; size -= 2) {
    lines = wrap(BLACK, all, size, ROOM)
    if (lines.length * size * 1.2 <= 340 && all.every((w) => width(BLACK, w.t, size) <= ROOM)) break
  }
  const out = [type(SANS, clip(SANS, kicker, 24, ROOM), 24, LEFT, 76, SOFT)]
  let y = 98
  for (const line of lines) {
    y += size * 1.2
    let x = LEFT
    for (const w of line) {
      out.push(type(BLACK, w.t, size, x, y, w.c))
      x += width(BLACK, `${w.t} `, size)
    }
  }
  if (foot) wrap(SANS, foot.split(' ').map((t) => ({ t })), 26, ROOM).slice(0, 3).forEach((l, i) => out.push(type(SANS, l.map((w) => w.t).join(' '), 26, LEFT, y + 56 + i * 34, SOFT)))
  out.push(type(BLACK, 'Obama', 34, LEFT, 562, INK), type(ITALIC, 'Eats', 34, LEFT + width(BLACK, 'Obama ', 34), 562, RED))
  if (credit) out.push(type(PLAIN, clip(PLAIN, `Photo: ${credit.replace(/^Photo:\s*/, '')}`, 15, ROOM), 15, LEFT, 594, '#6b7385'))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">${out.join('')}</svg>`
}

/** Photos where the usual crop loses somebody: a side to keep, or how far in from the left to start. */
const CROP = { '2016-05-23-bun-cha-huong-lien': 'east', '2011-11-01-the-white-house': 195 }

let made = 0
/** Reuses the kept copy unless the words, the photo or this file have changed. */
const SELF = readFileSync(fileURLToPath(import.meta.url))
async function keep(out, parts, make) {
  const h = createHash('sha1').update(SELF)
  for (const p of parts) h.update(p)
  const kept = join(cache, h.digest('hex'))
  if (!existsSync(kept)) {
    await make(kept)
    made++
  }
  copyFileSync(kept, join(dist, out))
}

const photos = new Map()
const photo = (local) => {
  if (!photos.has(local)) photos.set(local, readFileSync(join(root, 'public', local)))
  return photos.get(local)
}

async function card(name, m, text) {
  const svg = words({ ...text, credit: m.image.credit })
  await keep(`cards/${name}.jpg`, [svg, photo(m.image.local)], async (to) => {
    const from = CROP[m.id] ?? 'attention'
    const whole = sharp(photo(m.image.local)).rotate()
    const left = await (typeof from === 'number'
      ? whole.resize({ height: 630 }).extract({ left: from, top: 0, width: PHOTO, height: 630 })
      : whole.resize(PHOTO, 630, { fit: 'cover', position: from })
    ).toBuffer()
    await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#f7f3ea' } })
      .composite([{ input: left, left: 0, top: 0 }, { input: Buffer.from(svg), left: 0, top: 0 }])
      .jpeg({ quality: 78, mozjpeg: true })
      .toFile(to)
  })
}

/** Who was there, where the headline has no food to give. */
const company = (m) => (!hasDish(m) && m.with.length ? `With ${m.with.slice(0, 3).join(', ')}` : '')

const jobs = []
for (const local of new Set(MEALS_ONLY.filter((m) => m.image?.local).map((m) => m.image.local)))
  jobs.push(() =>
    keep(`thumbs/${local.split('/').pop().replace(/\.\w+$/, '')}.webp`, ['thumb', photo(local)], (to) =>
      sharp(photo(local)).rotate().resize({ width: 560, withoutEnlargement: true }).webp({ quality: 74 }).toFile(to),
    ),
  )

for (const m of MEALS_ONLY) {
  if (!m.image?.local) continue
  jobs.push(() => card(m.id, m, { kicker: `${m.venue}, ${placeLine(m)}`, ...headline(m, longDate(m.date).replace(/^\S+ /, '')), foot: company(m) }))
}
for (const day of CALENDAR) {
  const { meal } = birthdayMeal(day)
  if (!meal.image?.local) continue
  const near = hasDish(meal) ? undefined : nearestDish(day)
  const nearHead = near && headline(near.meal, '')
  jobs.push(() =>
    card(`birthday-${day}`, meal, {
      kicker: longDate(meal.date),
      ...headline(meal, dayName(meal.date.slice(5))),
      foot: near ? `${near.when}: ${nearHead.lead.replace(/^On , Obama('s)? /, (_, s) => (s ? 'his ' : 'he '))} ${nearHead.food}` : 'What did he eat on your birthday?',
    }),
  )
}
const star = (id) => MEALS_ONLY.find((m) => m.id === id)
jobs.push(
  () => card('home', star('2016-05-23-bun-cha-huong-lien'), { kicker: `${MEALS_ONLY.length.toLocaleString('en-GB')} meals, 2009 to 2017`, lead: 'What did Obama eat', food: 'on your birthday?' }),
  () => card('play', star('2014-07-10-franklin-barbecue'), { kicker: 'One photo, six dishes, three guesses', lead: 'What did', food: 'Obama order?', foot: 'A new one every day' }),
  () => card('been', star('2010-06-24-ray-s-hell-burger'), { kicker: `${OPEN_PLACES} places, still open`, lead: 'How many of Obama’s places', food: 'have you eaten at?' }),
)

const t = Date.now()
let next = 0
await Promise.all(Array.from({ length: 6 }, async () => { while (next < jobs.length) await jobs[next++]() }))
// The old address of the front page's picture, for links already out there.
await sharp(join(dist, 'cards/home.jpg')).png({ palette: true }).toFile(join(dist, 'og.png'))
console.log(`${jobs.length} pictures, ${made} new, ${((Date.now() - t) / 1000).toFixed(0)}s, ${(jobs.length ? statSync(join(dist, 'cards/home.jpg')).size / 1024 : 0).toFixed(0)} KB for the front page's`)
