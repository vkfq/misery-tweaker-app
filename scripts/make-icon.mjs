// Builds build/icon.ico from assets/cross.png (multi-size) if missing.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import pngToIco from 'png-to-ico'
import sharp from 'sharp'

const out = 'build/icon.ico'
if (existsSync(out)) process.exit(0)
mkdirSync('build', { recursive: true })
const sizes = [16, 24, 32, 48, 64, 128, 256]
const bufs = await Promise.all(
  sizes.map((s) =>
    sharp('assets/cross.png').resize(s, s, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
  )
)
writeFileSync(out, await pngToIco(bufs))
console.log('wrote', out)
