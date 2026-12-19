/** Per-frame state shared between React and the WebGL scenes. Mutated directly: no React renders. */
export type GlMode = 'idle' | 'charge' | 'apply' | 'done' | 'warn'
export type Part = 'cpu' | 'gpu' | 'ram' | 'ssd' | 'board'

export const bus = {
  mode: 'idle' as GlMode,
  charge: 0, // 0..1 while the Aggressive button is held
  scroll: 0, // 0..1 progress of the Home exploded-view section
  mouse: { x: 0, y: 0 }, // -1..1
  lit: { cpu: 0, gpu: 0, ram: 0, ssd: 0, board: 0 } as Record<Part, number>,
  pulse: 0 // seconds timestamp of the last tweak event (shockwave)
}

export const ACCENT = '#ff2a3d'

export const MODE_RGB: Record<GlMode, [number, number, number]> = {
  idle: [0.62, 0.66, 0.74],
  charge: [1, 0.16, 0.24],
  apply: [1, 0.16, 0.24],
  done: [0.2, 0.92, 0.56],
  warn: [1, 0.68, 0.18]
}

/** Which part of the 3D PC lights up when a step runs. */
export const STEP_PART: Record<string, Part> = {
  vbs: 'cpu', mitigations: 'cpu', power: 'cpu', ifeo: 'cpu', gamemode: 'cpu',
  hags: 'gpu', nvidia: 'gpu', gamebar: 'gpu', visual: 'gpu',
  sysmain: 'ram', services: 'ram', bgapps: 'ram', startup: 'ram', search: 'ram', notifications: 'ram',
  hibernate: 'ssd', clean: 'ssd', wu: 'ssd', tasks: 'ssd', onedrive: 'ssd', edge: 'ssd',
  defender: 'board', telemetry: 'board'
}

if (typeof window !== 'undefined') {
  window.addEventListener('pointermove', (e) => {
    bus.mouse.x = (e.clientX / window.innerWidth) * 2 - 1
    bus.mouse.y = -((e.clientY / window.innerHeight) * 2 - 1)
  }, { passive: true })
}
