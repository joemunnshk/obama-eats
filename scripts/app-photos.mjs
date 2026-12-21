// Which photos may go inside the iPhone app, and the copies that do.
//
// A photo is left out unless its credit names a licence that allows it: an
// official White House or other US government photograph, public domain, or
// Creative Commons. So a restaurant's own photo added to the website later
// stays out of the app without anybody having to remember.
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

/** Pages whose own licence does not back up the credit, found by checking each one. */
export const BLOCKED = new Map(Object.entries(JSON.parse(readFileSync(join(root, 'scripts/app-photos-blocked.json'), 'utf8'))))

export function licence(img) {
  const c = img.credit
  const cc = c.match(/CC (BY(?:-SA)?) (\d\.\d)( BR)?/i)
  if (cc) {
    const kind = cc[1].toLowerCase()
    return { name: `CC ${cc[1].toUpperCase()} ${cc[2]}${cc[3] ?? ''}`, url: `https://creativecommons.org/licenses/${kind}/${cc[2]}/${cc[3] ? 'br/' : ''}` }
  }
  if (/CC0/i.test(c)) return { name: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' }
  if (/public domain/i.test(c) || (/Official White House Photo|US Army photo/i.test(c) && /\.archives\.gov\/|commons\.wikimedia\.org\//.test(img.page ?? ''))) return { name: 'Public domain', url: '' }
  return null
}

export const allowed = (img) => Boolean(img && img.local && licence(img) && !BLOCKED.has(img.page))

/** The photo's part of storyScore in src/lib/data.ts, so the app picks the same meal for a day as the website. */
function rank(img) {
  if (['venue', 'area', 'like'].includes(img.shows) || (img.standIn && img.shows !== 'visit') || /^From an? (earlier|later) visit/.test(img.credit)) return 1
  return img.shows === 'visit' ? 2 : 4
}

const webp = (p) => p.replace(/\.\w+$/, '.webp')

/** meals.json as the app carries it. */
export const forApp = (meals) =>
  meals.map((m) => {
    if (!m.image) return m
    if (!allowed(m.image)) return { ...m, image: null, photoRank: rank(m.image) }
    const l = licence(m.image)
    return { ...m, image: { ...m.image, local: webp(m.image.local), licence: l.name, licenceUrl: l.url } }
  })

/** Copies the allowed photos into dist-app as WebP. Same size in pixels, about half the bytes. */
async function main() {
  const { default: sharp } = await import('sharp')
  const meals = JSON.parse(readFileSync(join(root, 'src/data/meals.json'), 'utf8'))
  const files = [...new Set(meals.filter((m) => allowed(m.image)).map((m) => m.image.local))]
  const cache = join(root, 'node_modules/.cache/app-photos')
  mkdirSync(cache, { recursive: true })
  mkdirSync(join(root, 'dist-app/photos'), { recursive: true })
  let before = 0
  let after = 0
  const one = async (f) => {
    const src = join(root, 'public', f)
    const name = webp(f.split('/').pop())
    const kept = join(cache, name)
    if (!existsSync(kept) || statSync(kept).mtimeMs < statSync(src).mtimeMs) await sharp(src).rotate().webp({ quality: 80, effort: 5 }).toFile(kept)
    const out = readFileSync(kept)
    writeFileSync(join(root, 'dist-app/photos', name), out)
    before += statSync(src).size
    after += out.length
  }
  for (let i = 0; i < files.length; i += 8) await Promise.all(files.slice(i, i + 8).map(one))
  const left = meals.filter((m) => m.image && !allowed(m.image)).length
  console.log(`${files.length} photos, ${(before / 1e6).toFixed(1)} MB to ${(after / 1e6).toFixed(1)} MB; left out on ${left} meals`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
