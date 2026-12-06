import type { BuilderParams } from '../../shared/crosshair'

// Crosshairs are pixel-aligned SVGs. preserveAspectRatio="none" lets Width/Height stretch them independently.

const svg = (w: number, h: number, body: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" shape-rendering="crispEdges">${body}</svg>`
  )}`

/** Builds a classic crosshair: arms, gap, thickness, outline, center dot, T-style. */
export function buildCrosshair(p: BuilderParams): string {
  const o = p.outline ? p.outlineThickness : 0
  const t = p.thickness
  const reach = Math.max(p.length > 0 ? p.gap + p.length : 0, p.dot ? Math.ceil((p.dotSize - t) / 2) : 0)
  const s = reach * 2 + t + o * 2 + 2
  const m = (s - t) / 2 // top-left of the centre cell
  const rects: [number, number, number, number][] = []
  if (p.length > 0) {
    if (!p.tStyle) rects.push([m, m - p.gap - p.length, t, p.length])
    rects.push([m, m + t + p.gap, t, p.length])
    rects.push([m - p.gap - p.length, m, p.length, t])
    rects.push([m + t + p.gap, m, p.length, t])
  }
  if (p.dot) {
    const d = p.dotSize
    const c = m + t / 2 - d / 2
    rects.push([c, c, d, d])
  }
  const outline = o ? rects.map(([x, y, w, h]) => `<rect x="${x - o}" y="${y - o}" width="${w + o * 2}" height="${h + o * 2}" fill="#000"/>`).join('') : ''
  const fill = rects.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${p.color}"/>`).join('')
  return svg(s, s, outline + fill)
}

function circle(c: string, rad: number, dot: boolean) {
  const s = rad * 2 + 6
  const m = s / 2
  return svg(
    s,
    s,
    `<g shape-rendering="geometricPrecision"><circle cx="${m}" cy="${m}" r="${rad}" fill="none" stroke="#000" stroke-opacity=".85" stroke-width="3"/><circle cx="${m}" cy="${m}" r="${rad}" fill="none" stroke="${c}" stroke-width="1.5"/></g>` +
      (dot ? `<rect x="${m - 2}" y="${m - 2}" width="4" height="4" fill="#000"/><rect x="${m - 1}" y="${m - 1}" width="2" height="2" fill="${c}"/>` : '')
  )
}

function chevron(c: string) {
  return svg(
    20,
    20,
    `<g shape-rendering="geometricPrecision" fill="none" stroke-linecap="square"><path d="M4 14 L10 8 L16 14" stroke="#000" stroke-opacity=".85" stroke-width="4"/><path d="M4 14 L10 8 L16 14" stroke="${c}" stroke-width="2"/></g>`
  )
}

const b = (p: Partial<BuilderParams>): string =>
  buildCrosshair({ color: '#00ff88', thickness: 2, length: 6, gap: 3, outline: true, outlineThickness: 1, dot: false, dotSize: 2, tStyle: false, ...p })

export const LIBRARY: { name: string; src: string }[] = [
  { name: 'Crosshair 1', src: b({}) },
  { name: 'Crosshair 2', src: b({ color: '#00ffff', length: 5, gap: 2, dot: true }) },
  { name: 'Crosshair 3', src: b({ color: '#ffffff', length: 8, gap: 4, thickness: 1 }) },
  { name: 'Crosshair 4', src: b({ color: '#ff2bd6', tStyle: true }) },
  { name: 'Crosshair 5', src: b({ length: 0, dot: true, dotSize: 4 }) },
  { name: 'Crosshair 6', src: circle('#ffffff', 10, true) },
  { name: 'Crosshair 7', src: circle('#00ffff', 6, false) },
  { name: 'Crosshair 8', src: chevron('#ffee00') },
  { name: 'Crosshair 9', src: b({ color: '#ff3b3b', length: 4, gap: 1, dot: true }) }
]
