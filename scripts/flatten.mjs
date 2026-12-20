// Removes the transparency channel from PNGs, in place: node scripts/flatten.mjs a.png b.png
import { readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

for (const f of process.argv.slice(2)) writeFileSync(f, await sharp(readFileSync(f)).flatten({ background: '#f7f3ea' }).removeAlpha().png().toBuffer())
