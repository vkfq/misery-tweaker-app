import { BUILDER_DEFAULTS, CROSSHAIR_DEFAULTS, type CrosshairState } from '../../shared/crosshair'
import type { DisplayLook } from '../../shared/display'
import { buildCrosshair, LIBRARY } from './crosshairs'

/** Compact share codes: "MSRY-X1." / "MSRY-D1." + base64url(JSON). Short enough for a Discord message. */
const enc = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const dec = (s: string) => JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/')))
const MAX_IMG = 1500 // uploaded images only fit a code when tiny

export function crosshairCode(s: CrosshairState): { code: string; imageDropped: boolean } {
  const lib = LIBRARY.findIndex((c) => c.src === s.src)
  const isBuilder = s.src === buildCrosshair(s.builder)
  const src = lib >= 0 ? lib : isBuilder ? 'b' : s.src && s.src.length <= MAX_IMG ? s.src : 'b'
  const o = { g: [s.width, s.height, s.lockAspect ? 1 : 0, s.opacity, s.x, s.y], b: s.builder, s: src, n: lib >= 0 || src === 'b' ? undefined : s.name }
  return { code: `MSRY-X1.${enc(o)}`, imageDropped: lib < 0 && !isBuilder && src === 'b' }
}

export function parseCrosshair(code: string): CrosshairState | null {
  const m = code.trim().match(/^MSRY-X1\.([\w-]+)$/)
  if (!m) return null
  try {
    const o = dec(m[1])
    const [width, height, lock, opacity, x, y] = o.g as number[]
    const builder = { ...BUILDER_DEFAULTS, ...(o.b ?? {}) }
    const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d)
    const src = typeof o.s === 'number' ? LIBRARY[o.s]?.src ?? null : o.s === 'b' ? buildCrosshair(builder) : typeof o.s === 'string' && o.s.startsWith('data:image/') ? o.s : null
    if (!src) return null
    const name = typeof o.s === 'number' ? LIBRARY[o.s].name : o.s === 'b' ? 'Custom' : String(o.n ?? 'Imported').slice(0, 24)
    return {
      ...CROSSHAIR_DEFAULTS,
      src,
      name,
      builder,
      width: num(width, 10, 800, 100),
      height: num(height, 10, 800, 100),
      lockAspect: !!lock,
      opacity: num(opacity, 5, 100, 100),
      x: num(x, -500, 500, 0),
      y: num(y, -500, 500, 0)
    }
  } catch {
    return null
  }
}

export const lookCode = (l: DisplayLook) => `MSRY-D1.${enc([l.sat, l.temp, l.gamma, l.contrast])}`

export function parseLook(code: string): DisplayLook | null {
  const m = code.trim().match(/^MSRY-D1\.([\w-]+)$/)
  if (!m) return null
  try {
    const [sat, temp, gamma, contrast] = dec(m[1]) as number[]
    const ok = [sat, temp, gamma, contrast].every((v) => typeof v === 'number' && Number.isFinite(v))
    if (!ok) return null
    const c = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
    return { sat: c(sat, 0, 200), temp: c(temp, 3000, 9500), gamma: c(gamma, 0.5, 2), contrast: c(contrast, 60, 150) }
  } catch {
    return null
  }
}
