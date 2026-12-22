import { useState } from 'react'

type Words = { kicker: string; lead: string; food: string; foot?: string }
const W = 1080
const H = 1920
const EDGE = 84

/** Lines that fit, each a run of words with its colour. */
function wrap(c: CanvasRenderingContext2D, words: { t: string; red: boolean }[], width: number) {
  const lines: { t: string; red: boolean }[][] = [[]]
  let used = 0
  const space = c.measureText(' ').width
  for (const w of words) {
    const wide = c.measureText(w.t).width
    if (used && used + space + wide > width) {
      lines.push([])
      used = 0
    }
    lines[lines.length - 1].push(w)
    used += (used ? space : 0) + wide
  }
  return lines
}

async function draw({ kicker, lead, food, foot }: Words, photo?: string, credit?: string): Promise<Blob> {
  await Promise.all(['900 90px Merriweather', '700 60px Merriweather', '600 34px "Public Sans"'].map((f) => document.fonts.load(f).catch(() => [])))
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')!
  c.fillStyle = '#f7f3ea'
  c.fillRect(0, 0, W, H)
  c.textBaseline = 'alphabetic'
  let y = 300
  if (photo) {
    const img = new Image()
    img.src = photo
    await img.decode()
    // Clear of the strip the phone's own story controls sit on.
    const top = 230
    const h = 810
    const k = Math.max(W / img.naturalWidth, h / img.naturalHeight)
    const sw = W / k
    const sh = h / k
    c.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, top, W, h)
    y = top + h
    if (credit) {
      c.font = '400 22px "Public Sans", sans-serif'
      c.fillStyle = '#6b7385'
      let t = credit
      while (c.measureText(t).width > W - EDGE * 2) t = `${t.slice(0, -2).trimEnd()}…`
      c.fillText(t, EDGE, y + 38)
    }
    y += 130
  } else y = 620
  c.font = '600 38px "Public Sans", sans-serif'
  c.fillStyle = '#4a5468'
  c.fillText(kicker, EDGE, y)
  const words = [...lead.split(' ').map((t) => ({ t, red: false })), ...food.split(' ').filter(Boolean).map((t) => ({ t, red: true }))]
  let size = photo ? 96 : 150
  let lines
  do {
    c.font = `900 ${size}px Merriweather, Georgia, serif`
    lines = wrap(c, words, W - EDGE * 2)
    size -= 4
  } while (lines.length * size * 1.22 > 370 && size > 48)
  y += 28
  for (const line of lines) {
    y += (size + 4) * 1.2
    let x = EDGE
    for (const w of line) {
      c.fillStyle = w.red ? '#b3261e' : '#14213d'
      c.fillText(w.t, x, y)
      x += c.measureText(`${w.t} `).width
    }
  }
  if (foot) {
    c.font = '600 40px "Public Sans", sans-serif'
    c.fillStyle = '#4a5468'
    c.fillText(foot, EDGE, y + 90)
  }
  c.font = '900 54px Merriweather, Georgia, serif'
  c.fillStyle = '#14213d'
  c.fillText('obamaeats.com', EDGE, H - 150)
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/jpeg', 0.92))
}

/**
 * A tall picture for a phone's story. On a phone it opens the share sheet,
 * which has Save Image and Instagram in it. On a computer it downloads.
 * The iPhone app does not have it: its share sheet takes links only.
 */
export function SaveImage({ name, photo, credit, ...words }: Words & { name: string; photo?: string; credit?: string }) {
  const [said, setSaid] = useState('')
  if (__APP__) return null
  const save = async () => {
    try {
      const file = new File([await draw(words, photo, credit)], `${name}.jpg`, { type: 'image/jpeg' })
      if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
        // Closing the sheet rejects the promise; that is not an error.
        await navigator.share({ files: [file] }).catch(() => {})
        return
      }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(file)
      a.download = file.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
      setSaid('Saved')
    } catch {
      setSaid('That did not work. Try again')
    }
    setTimeout(() => setSaid(''), 2500)
  }
  return (
    <button type="button" className="btn" onClick={save}>
      <span aria-live="polite">{said || 'Save image'}</span>
    </button>
  )
}
