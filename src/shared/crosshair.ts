export interface BuilderParams {
  color: string
  thickness: number // px
  length: number // px, 0 = no arms
  gap: number // px from center
  outline: boolean
  outlineThickness: number // px
  dot: boolean
  dotSize: number // px
  tStyle: boolean // no top arm
}

export interface CrosshairState {
  src: string | null // data URL
  name: string
  width: number // % of native size
  height: number // %
  lockAspect: boolean
  opacity: number // %
  x: number // px offset from screen center
  y: number
  builder: BuilderParams
}

export interface SavedCrosshair { id: string; name: string; src: string }

export const BUILDER_DEFAULTS: BuilderParams = {
  color: '#00ff88',
  thickness: 2,
  length: 6,
  gap: 3,
  outline: true,
  outlineThickness: 1,
  dot: false,
  dotSize: 2,
  tStyle: false
}

export const CROSSHAIR_DEFAULTS: Omit<CrosshairState, 'src' | 'name' | 'builder'> = {
  width: 100,
  height: 100,
  lockAspect: true,
  opacity: 100,
  x: 0,
  y: 0
}
