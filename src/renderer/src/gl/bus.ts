/** Per-frame state shared between React and the WebGL scenes. Mutated directly: no React renders. */
export type GlMode = 'idle' | 'charge' | 'apply' | 'done' | 'warn'
export type Part = 'cpu' | 'gpu' | 'ram' | 'ssd' | 'board'

export const bus = {
  mode: 'idle' as GlMode,
  charge: 0, // 0..1 while the Aggressive button is held
  scroll: 0, // 0..1 explode amount (mirrors bus.explode)
  explode: 0, // 0 assembled .. 1 fully exploded (tweened per chapter)
  focus: { cpu: 0, gpu: 0, ram: 0, ssd: 0, board: 0 } as Record<Part, number>, // 1 on the part being showcased
  cam: { tx: 0, ty: 0.5, tz: 0, dist: 11, az: 0.55, el: 0.62, fov: 38, roll: 0, ox: 0, yaw: 0.6, pitch: 0.38, spin: 0.12 }, // orbit camera + rig pose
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

/** How far (in rig units) each part travels at explode = 1, and where its visual center sits when assembled. */
export const EXPLODE = 1.4
export const PART_DIR: Record<Part, [number, number, number]> = { board: [0, -1.4, 0], cpu: [-1.3, 1.9, -0.6], ram: [1.4, 2.1, -0.8], gpu: [-0.5, 1.3, 1.6], ssd: [1.6, 0.8, 1.3] }
export const PART_BASE: Record<Part, [number, number, number]> = { board: [0, 0, 0], cpu: [0.05, 0.72, -0.9], ram: [1.35, 0.45, -1.0], gpu: [0.19, 0.55, 1.45], ssd: [0.55, 0.1, 0.3] }
