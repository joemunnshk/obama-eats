// Draws the app's icon and launch picture from the website's own mark and
// wordmark. Needs Google Chrome. Run by hand when the mark changes.
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const assets = 'ios/App/App/Assets.xcassets'
const font = (f) => `data:font/woff2;base64,${readFileSync(`node_modules/@fontsource-variable/merriweather/files/${f}`).toString('base64')}`
const b = await chromium.launch({ channel: 'chrome' })

// The favicon without its border: iOS cuts the corners itself.
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="1024" height="1024"><rect width="32" height="32" fill="#f7f3ea"/><text x="16" y="23" text-anchor="middle" font-family="Georgia, serif" font-size="25" font-weight="700" fill="#14213d">O</text><path d="M8.2 26.6h15.6" stroke="#b3261e" stroke-width="2.3" stroke-linecap="round"/></svg>`
let p = await b.newPage({ viewport: { width: 1024, height: 1024 } })
await p.setContent(`<style>*{margin:0}svg{display:block}</style>${icon}`)
await sharp(await p.screenshot()).removeAlpha().png().toFile(`${assets}/AppIcon.appiconset/AppIcon-512@2x.png`)

p = await b.newPage({ viewport: { width: 2732, height: 2732 } })
await p.setContent(`<style>@font-face{font-family:M;src:url(${font('merriweather-latin-opsz-normal.woff2')});font-weight:300 900}@font-face{font-family:M;font-style:italic;src:url(${font('merriweather-latin-opsz-italic.woff2')});font-weight:300 900}
body{margin:0;height:100vh;display:grid;place-items:center;background:#f7f3ea;font:900 130px/1 M;letter-spacing:-.02em;color:#14213d}i{color:#b3261e;font-weight:700}</style><div>Obama <i>Eats</i></div>`)
await p.evaluate(() => document.fonts.ready)
await sharp(await p.screenshot()).removeAlpha().png({ palette: true }).toFile(`${assets}/Splash.imageset/splash.png`)
await b.close()
