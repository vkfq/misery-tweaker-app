export interface DisplayLook { sat: number; temp: number; gamma: number; contrast: number }
export interface SavedLook { id: string; name: string; look: DisplayLook }

export const NEUTRAL: DisplayLook = { sat: 100, temp: 6500, gamma: 1, contrast: 100 }

export const PRESETS: { name: string; desc: string; look: DisplayLook }[] = [
  { name: 'Neutral', desc: 'Default Windows colors', look: NEUTRAL },
  { name: 'Saturated', desc: 'Boosts color vibrancy so targets pop', look: { sat: 145, temp: 6500, gamma: 1, contrast: 104 } },
  { name: 'Warm', desc: 'Warmer palette, less harsh blue', look: { sat: 105, temp: 5200, gamma: 1, contrast: 100 } },
  { name: 'Night', desc: 'Lifts dark shadows, cooler tone', look: { sat: 110, temp: 7200, gamma: 1.35, contrast: 96 } },
  { name: 'High Contrast', desc: 'Maximum silhouette and detail readability', look: { sat: 120, temp: 6500, gamma: 0.95, contrast: 125 } }
]

export const isNeutral = (l: DisplayLook) =>
  l.sat === NEUTRAL.sat && l.temp === NEUTRAL.temp && l.gamma === NEUTRAL.gamma && l.contrast === NEUTRAL.contrast
