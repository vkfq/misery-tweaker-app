export type BgKind = 'none' | 'preset' | 'image' | 'video'

export interface Appearance {
  bgKind: BgKind
  bgValue: string // preset id, or misery-bg:// URL for custom files
  bgName: string
  blur: number // px 0–40
  brightness: number // % 0–150
  opacity: number // % 0–100
  grid: boolean
  gridOpacity: number // % 0–100
}

export const APPEARANCE_DEFAULTS: Appearance = {
  bgKind: 'preset',
  bgValue: 'obsidian',
  bgName: 'Obsidian',
  blur: 0,
  brightness: 100,
  opacity: 60,
  grid: true,
  gridOpacity: 35
}

/** Built-in backdrops, drawn with CSS so they're sharp at any size and cost nothing to ship. */
export const BG_PRESETS: { id: string; name: string; css: string }[] = [
  {
    id: 'obsidian',
    name: 'Obsidian',
    css: 'radial-gradient(ellipse at 20% 0%, #26262c 0%, transparent 55%), radial-gradient(ellipse at 100% 100%, #1b1b20 0%, transparent 50%), #09090b'
  },
  {
    id: 'silver-haze',
    name: 'Silver Haze',
    css: 'radial-gradient(ellipse at 70% 20%, rgba(220,220,230,.22) 0%, transparent 45%), radial-gradient(ellipse at 10% 90%, rgba(160,160,175,.15) 0%, transparent 50%), linear-gradient(160deg, #141417 0%, #0a0a0c 100%)'
  },
  {
    id: 'scanline',
    name: 'Scanline',
    css: 'repeating-linear-gradient(0deg, rgba(255,255,255,.035) 0 1px, transparent 1px 4px), radial-gradient(ellipse at 50% 40%, #1f1f24 0%, #070708 70%)'
  },
  {
    id: 'crimson',
    name: 'Crimson Static',
    css: 'radial-gradient(ellipse at 85% 15%, rgba(190,20,40,.35) 0%, transparent 45%), radial-gradient(ellipse at 0% 100%, rgba(90,0,20,.4) 0%, transparent 55%), #08070a'
  },
  {
    id: 'abyss',
    name: 'Abyss',
    css: 'radial-gradient(ellipse at 30% 110%, rgba(30,90,140,.35) 0%, transparent 55%), radial-gradient(ellipse at 90% 0%, rgba(40,60,110,.25) 0%, transparent 50%), #050609'
  },
  {
    id: 'sacred',
    name: 'Sacred',
    css: 'url(./cross.png) center 45% / 46vh no-repeat, radial-gradient(ellipse at 50% 45%, #232328 0%, #08080a 65%)'
  }
]
