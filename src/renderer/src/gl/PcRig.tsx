import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Float, Lightformer, RoundedBox } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import { useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { ACCENT, bus, type Part } from './bus'

const accent = new THREE.Color(ACCENT)

/* ---------- procedural textures (canvas): no image files, no extra bytes ---------- */
const rng = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) {
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  draw(cv.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(cv)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const BW = 4.4, BD = 4.8
const pcbTex = canvasTex(1024, 1117, (c, w, h) => {
  const r = rng(7)
  const px = (x: number) => ((x + BW / 2) / BW) * w
  const pz = (z: number) => ((z + BD / 2) / BD) * h
  c.fillStyle = '#0a0c0f'; c.fillRect(0, 0, w, h)
  for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${40 + r() * 30},${55 + r() * 30},${50 + r() * 30},${0.03 + r() * 0.05})`; c.fillRect(r() * w, r() * h, 1.5, 1.5) }
  // routed traces: orthogonal runs with 45° bends
  c.lineCap = 'round'; c.lineJoin = 'round'
  for (let i = 0; i < 260; i++) {
    let x = r() * w, y = r() * h
    c.beginPath(); c.moveTo(x, y)
    const horiz = r() > 0.5
    for (let s = 0; s < 3 + ((r() * 3) | 0); s++) {
      const len = 30 + r() * 150
      if ((s % 2 === 0) === horiz) x += (r() > 0.5 ? 1 : -1) * len; else y += (r() > 0.5 ? 1 : -1) * len
      c.lineTo(x, y)
    }
    c.strokeStyle = r() > 0.25 ? 'rgba(46,78,70,0.75)' : 'rgba(150,115,60,0.5)'
    c.lineWidth = 1.5 + r() * 2
    c.stroke()
    c.fillStyle = 'rgba(190,150,80,0.85)'; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill()
  }
  // vias
  for (let i = 0; i < 700; i++) { const x = r() * w, y = r() * h; c.fillStyle = 'rgba(170,135,70,0.75)'; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); c.fillStyle = '#05060a'; c.beginPath(); c.arc(x, y, 1.2, 0, 7); c.fill() }
  // silkscreen
  c.strokeStyle = 'rgba(160,166,180,0.7)'; c.fillStyle = 'rgba(160,166,180,0.85)'; c.lineWidth = 2
  c.strokeRect(px(-1.25), pz(-1.65), px(-0.05) - px(-1.25), pz(-0.35) - pz(-1.65))
  c.font = 'bold 20px monospace'
  c.fillText('LGA/AM4', px(-1.2), pz(-1.58))
  c.font = 'bold 16px monospace'
  ;[['DDR4_A1', 0.7], ['DDR4_B1', 0.9], ['DDR4_A2', 1.1], ['DDR4_B2', 1.3]].forEach(([t, x]) => { c.save(); c.translate(px(x as number), pz(-1.95)); c.rotate(-Math.PI / 2); c.fillText(t as string, 0, 0); c.restore() })
  c.fillText('PCIE_X16', px(-1.8), pz(1.62))
  c.fillText('M2_1', px(1.0), pz(1.28))
  c.font = 'bold 54px sans-serif'; c.fillStyle = 'rgba(200,205,215,0.9)'
  c.fillText('MISERY', px(-1.85), pz(2.2))
  c.font = '18px monospace'; c.fillStyle = 'rgba(160,166,180,0.7)'
  c.fillText('AGGRESSIVE  EDITION  ·  REV 1.1', px(-1.85), pz(2.33))
  // screw holes
  ;[[-1.95, -2.1], [1.95, -2.1], [-1.95, 2.1], [1.95, 2.1], [0.2, -0.1], [-0.2, 2.1]].forEach(([x, z]) => {
    c.fillStyle = '#c0a050'; c.beginPath(); c.arc(px(x), pz(z), 13, 0, 7); c.fill()
    c.fillStyle = '#06070a'; c.beginPath(); c.arc(px(x), pz(z), 7, 0, 7); c.fill()
  })
})

const brushedTex = canvasTex(512, 512, (c, w, h) => {
  const r = rng(3)
  c.fillStyle = '#808080'; c.fillRect(0, 0, w, h)
  for (let i = 0; i < 1400; i++) {
    const v = r() > 0.5 ? 255 : 0
    c.fillStyle = `rgba(${v},${v},${v},${0.04 + r() * 0.12})`
    c.fillRect(r() * w * 0.6, r() * h, 60 + r() * w * 0.7, 1 + r() * 1.4)
  }
}, false)
brushedTex.wrapS = brushedTex.wrapT = THREE.RepeatWrapping

function labelTex(w: number, h: number, bg: string, fg: string, title: string, sub: string, stripe?: string) {
  return canvasTex(w, h, (c) => {
    const g = c.createLinearGradient(0, 0, w, h)
    g.addColorStop(0, bg); g.addColorStop(1, '#101114')
    c.fillStyle = g; c.fillRect(0, 0, w, h)
    if (stripe) { c.fillStyle = stripe; c.fillRect(0, h * 0.86, w, h * 0.04) }
    c.fillStyle = fg
    c.font = `bold ${h * 0.34}px sans-serif`; c.textBaseline = 'middle'
    c.fillText(title, w * 0.06, h * 0.4)
    c.font = `${h * 0.14}px monospace`
    c.fillText(sub, w * 0.06, h * 0.7)
  })
}
const cpuTex = canvasTex(256, 256, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#d5d8df'); g.addColorStop(0.5, '#9ea2ac'); g.addColorStop(1, '#c4c7cf')
  c.fillStyle = g; c.fillRect(0, 0, w, h)
  c.strokeStyle = 'rgba(40,42,50,0.7)'; c.lineWidth = 3; c.strokeRect(16, 16, w - 32, h - 32)
  c.fillStyle = '#2a2c33'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'
  c.fillText('MISERY', w / 2, 112); c.font = '16px monospace'; c.fillText('R5 1600 · 3.2GHz', w / 2, 140); c.fillText('6C / 12T', w / 2, 162)
  c.fillStyle = '#2a2c33'; c.beginPath(); c.moveTo(16, 16); c.lineTo(52, 16); c.lineTo(16, 52); c.fill()
})
const ramTex = labelTex(512, 128, '#2a2c33', '#e6e8ee', 'MISERY', 'DDR4 · 3200MT/s · CL16', '#ff2a3d')
const ssdTex = labelTex(256, 96, '#34363d', '#e6e8ee', 'MISERY NVMe', '1TB · PCIe 3.0 x4', '#ff2a3d')

/* ---------- materials ---------- */
const brushed = (color: string, metalness = 0.95, roughness = 0.85) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, map: brushedTex, roughnessMap: brushedTex })
const silverM = brushed('#b8bcc6')
const darkM = brushed('#2b2d34', 0.85, 0.95)
const goldM = new THREE.MeshStandardMaterial({ color: '#c9a24b', metalness: 1, roughness: 0.28 })
const chipM = new THREE.MeshStandardMaterial({ color: '#0b0b0d', metalness: 0.1, roughness: 0.4 })
const capM = new THREE.MeshStandardMaterial({ color: '#9a9ea8', metalness: 0.9, roughness: 0.28 })
const capBand = new THREE.MeshStandardMaterial({ color: '#101114', metalness: 0.2, roughness: 0.5 })
const slotM = new THREE.MeshStandardMaterial({ color: '#17181d', metalness: 0.2, roughness: 0.55 })
const pcb = new THREE.MeshStandardMaterial({ color: '#0b0d10', metalness: 0.35, roughness: 0.5 })
const pcbTop = new THREE.MeshStandardMaterial({ map: pcbTex, metalness: 0.35, roughness: 0.45 })

const glowMat = (base = '#16161a') => {
  const m = new THREE.MeshStandardMaterial({ color: base, metalness: 0.85, roughness: 0.32, emissive: accent, emissiveIntensity: 0.15 })
  m.userData.glow = true
  return m
}

/** One explodable part: slides along `dir` with scroll and glows when its tweaks run. */
function Piece({ part, dir, children }: { part: Part; dir: [number, number, number]; children: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  const mats = useRef<THREE.MeshStandardMaterial[]>([])
  const v = useMemo(() => new THREE.Vector3(...dir), [dir])
  useFrame((_, dt) => {
    if (!g.current) return
    // ease-in-out on scroll progress; parts leave in sequence by their distance
    const p = THREE.MathUtils.smoothstep(bus.scroll, 0.08, 0.7)
    g.current.position.copy(v).multiplyScalar(p)
    g.current.rotation.y = p * 0.25 * Math.sign(dir[0] || 1)
    // decay the glow so each step reads as a flash
    bus.lit[part] = Math.max(0, bus.lit[part] - dt * 0.35)
    if (!mats.current.length) g.current.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if (m?.userData?.glow) mats.current.push(m) })
    for (const m of mats.current) m.emissiveIntensity = 0.15 + bus.lit[part] * 6
  })
  return <group ref={g}>{children}</group>
}

/** Stack of thin horizontal plates (heatsink fins). */
function Fins({ n, size, pitch, mat, pos = [0, 0, 0] }: { n: number; size: [number, number, number]; pitch: number; mat: THREE.Material; pos?: [number, number, number] }) {
  return (
    <group position={pos}>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} position={[0, i * pitch, 0]} material={mat}><boxGeometry args={size} /></mesh>
      ))}
    </group>
  )
}

function Board() {
  const m = useMemo(() => glowMat('#0d0e12'), [])
  return (
    <group>
      <RoundedBox args={[BW, 0.08, BD]} radius={0.03} material={pcb} />
      <mesh position={[0, 0.0405, 0]} rotation={[-Math.PI / 2, 0, 0]} material={pcbTop}><planeGeometry args={[BW, BD]} /></mesh>
      {/* glowing traces (lit by tweak steps) */}
      {Array.from({ length: 10 }, (_, i) => (
        <mesh key={i} position={[-1.7 + i * 0.36, 0.047, 1.95]} material={m}><boxGeometry args={[0.02, 0.008, 0.5]} /></mesh>
      ))}
      {/* VRM heatsinks */}
      <group position={[-1.65, 0.05, -1.0]}>
        <mesh position={[0, 0.06, 0]} material={darkM}><boxGeometry args={[0.4, 0.12, 1.5]} /></mesh>
        <Fins n={7} size={[0.38, 0.015, 1.48]} pitch={0.04} mat={silverM} pos={[0, 0.14, 0]} />
      </group>
      <group position={[-0.6, 0.05, -2.05]}>
        <mesh position={[0, 0.06, 0]} material={darkM}><boxGeometry args={[1.5, 0.12, 0.38]} /></mesh>
        <Fins n={7} size={[1.48, 0.015, 0.36]} pitch={0.04} mat={silverM} pos={[0, 0.14, 0]} />
      </group>
      {/* chipset heatsink */}
      <group position={[1.5, 0.04, 0.28]}>
        <mesh position={[0, 0.04, 0]} material={darkM}><boxGeometry args={[0.6, 0.08, 0.5]} /></mesh>
        <Fins n={4} size={[0.58, 0.012, 0.48]} pitch={0.03} mat={silverM} pos={[0, 0.1, 0]} />
      </group>
      {/* RAM slots */}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0.75 + i * 0.2, 0.1, -1.0]} material={slotM}><boxGeometry args={[0.09, 0.1, 1.9]} /></mesh>
      ))}
      {/* PCIe slot */}
      <mesh position={[-0.2, 0.08, 1.1]} material={slotM}><boxGeometry args={[3.2, 0.07, 0.14]} /></mesh>
      {/* capacitors */}
      {Array.from({ length: 8 }, (_, i) => (
        <group key={i} position={[-2.05, 0.04, -1.75 + i * 0.22]}>
          <mesh position={[0, 0.07, 0]} material={capM}><cylinderGeometry args={[0.07, 0.07, 0.14, 16]} /></mesh>
          <mesh position={[0, 0.1, 0]} material={capBand}><cylinderGeometry args={[0.072, 0.072, 0.05, 16]} /></mesh>
        </group>
      ))}
      {/* 24-pin + 8-pin power */}
      <mesh position={[2.0, 0.15, -0.8]} material={slotM}><boxGeometry args={[0.2, 0.22, 1.0]} /></mesh>
      <mesh position={[0.55, 0.12, -2.05]} material={slotM}><boxGeometry args={[0.4, 0.16, 0.2]} /></mesh>
    </group>
  )
}

function Cpu() {
  const m = useMemo(() => glowMat('#2a2b31'), [])
  const pipes = [-0.42, -0.14, 0.14, 0.42]
  return (
    <group position={[-0.6, 0.12, -1.0]}>
      <mesh material={pcb}><boxGeometry args={[1.1, 0.06, 1.1]} /></mesh>
      {/* heat spreader with printed label */}
      <mesh position={[0, 0.07, 0]} material={silverM}><boxGeometry args={[0.85, 0.08, 0.85]} /></mesh>
      <mesh position={[0, 0.112, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.8, 0.8]} /><meshStandardMaterial map={cpuTex} metalness={0.85} roughness={0.35} /></mesh>
      {/* tower cooler: base, heatpipes, stacked fins */}
      <mesh position={[0, 0.2, 0]} material={darkM}><boxGeometry args={[0.95, 0.1, 0.95]} /></mesh>
      {pipes.map((x) => (
        <mesh key={x} position={[x, 0.55, 0]} material={goldM}><cylinderGeometry args={[0.035, 0.035, 0.7, 12]} /></mesh>
      ))}
      <Fins n={18} size={[1.2, 0.012, 1.0]} pitch={0.04} mat={silverM} pos={[0, 0.3, 0]} />
      <mesh position={[0, 1.02, 0]} material={darkM}><boxGeometry args={[1.22, 0.03, 1.02]} /></mesh>
      <mesh position={[0, 1.04, 0]} material={m}><boxGeometry args={[0.08, 0.01, 1.0]} /></mesh>
    </group>
  )
}

function Ram() {
  const m = useMemo(() => glowMat('#1c1d22'), [])
  return (
    <group position={[0.75, 0.45, -1.0]}>
      {[0, 1, 2, 3].map((i) => (
        <group key={i} position={[i * 0.2, 0, 0]}>
          <mesh material={pcb}><boxGeometry args={[0.03, 0.7, 1.9]} /></mesh>
          {/* spreader plates */}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.03, 0.06, 0]} material={darkM}><boxGeometry args={[0.025, 0.56, 1.86]} /></mesh>
          ))}
          {/* chips peeking below the spreader */}
          {[-0.6, -0.2, 0.2, 0.6].map((z) => (
            <mesh key={z} position={[0, -0.28, z]} material={chipM}><boxGeometry args={[0.045, 0.1, 0.3]} /></mesh>
          ))}
          {/* gold contacts */}
          <mesh position={[0, -0.355, 0]} material={goldM}><boxGeometry args={[0.032, 0.03, 1.7]} /></mesh>
          {/* light bar */}
          <mesh position={[0, 0.36, 0]} material={m}><boxGeometry args={[0.07, 0.04, 1.88]} /></mesh>
          {i === 3 && (
            <mesh position={[0.046, 0.08, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[1.5, 0.38]} /><meshStandardMaterial map={ramTex} metalness={0.4} roughness={0.5} /></mesh>
          )}
        </group>
      ))}
    </group>
  )
}

function Gpu() {
  const m = useMemo(() => glowMat('#18191e'), [])
  const fan = useRef<THREE.Group>(null)
  useFrame((_, dt) => { if (fan.current) fan.current.children.forEach((c) => (c.rotation.y += dt * (2 + bus.lit.gpu * 20))) })
  return (
    <group position={[-0.2, 0.55, 1.1]}>
      <RoundedBox args={[3.6, 0.42, 1.2]} radius={0.06} material={darkM} />
      {/* backplate + rear heatsink */}
      <mesh position={[0, 0.225, 0]} material={darkM}><boxGeometry args={[3.5, 0.02, 1.12]} /></mesh>
      <mesh position={[0, 0.236, 0]} material={m}><boxGeometry args={[3.4, 0.006, 0.05]} /></mesh>
      <Fins n={9} size={[0.3, 0.012, 1.1]} pitch={0.035} mat={silverM} pos={[1.7, -0.14, 0]} />
      {/* I/O bracket + PCIe fingers + power plug */}
      <mesh position={[-1.84, -0.02, 0]} material={silverM}><boxGeometry args={[0.03, 0.55, 1.15]} /></mesh>
      <mesh position={[-0.2, -0.24, 0]} material={goldM}><boxGeometry args={[2.6, 0.03, 0.1]} /></mesh>
      <mesh position={[1.3, 0.24, -0.35]} material={slotM}><boxGeometry args={[0.3, 0.1, 0.2]} /></mesh>
      <group ref={fan}>
        {[-0.9, 0.5].map((x) => (
          <group key={x} position={[x, -0.22, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={slotM}><torusGeometry args={[0.45, 0.035, 8, 40]} /></mesh>
            <mesh position={[0, 0.01, 0]} material={silverM}><cylinderGeometry args={[0.1, 0.1, 0.03, 20]} /></mesh>
            {Array.from({ length: 9 }, (_, i) => (
              <mesh key={i} rotation={[0, (i / 9) * Math.PI * 2, 0.35]} position={[0, 0, 0]} material={m}><boxGeometry args={[0.4, 0.01, 0.13]} /></mesh>
            ))}
          </group>
        ))}
      </group>
    </group>
  )
}

function Ssd() {
  const m = useMemo(() => glowMat('#202127'), [])
  return (
    <group position={[1.2, 0.1, 1.7]}>
      <mesh material={pcb}><boxGeometry args={[0.95, 0.03, 0.26]} /></mesh>
      <mesh position={[0, 0.03, 0]} material={m}><boxGeometry args={[0.2, 0.025, 0.24]} /></mesh>
      {[-0.32, 0.1, 0.32].map((x) => (
        <mesh key={x} position={[x, 0.032, 0]} material={chipM}><boxGeometry args={[0.16, 0.03, 0.2]} /></mesh>
      ))}
      <mesh position={[-0.47, 0, 0]} material={goldM}><boxGeometry args={[0.04, 0.032, 0.2]} /></mesh>
      <mesh position={[0.12, 0.049, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.38, 0.14]} /><meshStandardMaterial map={ssdTex} metalness={0.3} roughness={0.5} /></mesh>
    </group>
  )
}

function Rig() {
  const root = useRef<THREE.Group>(null)
  useFrame((s, dt) => {
    if (!root.current) return
    const spin = 0.12 + bus.charge * 1.6
    root.current.rotation.y += dt * spin
    root.current.rotation.x += ((bus.mouse.y * 0.18 + 0.38 - bus.scroll * 0.25) - root.current.rotation.x) * 0.05
    root.current.position.y = Math.sin(s.clock.elapsedTime * 0.8) * 0.06
    // dolly out while exploding so parts never leave the frame
    const z = 8.6 + THREE.MathUtils.smoothstep(bus.scroll, 0.05, 0.7) * 3.4
    s.camera.position.z += (z - s.camera.position.z) * 0.08
    s.camera.position.y += (3.4 + bus.scroll * 1.2 - s.camera.position.y) * 0.08
    s.camera.lookAt(0, 0.6, 0)
  })
  return (
    <group ref={root} rotation={[0.38, 0.6, 0]}>
      <Piece part="board" dir={[0, -1.4, 0]}><Board /></Piece>
      <Piece part="cpu" dir={[-1.3, 1.9, -0.6]}><Cpu /></Piece>
      <Piece part="ram" dir={[1.4, 2.1, -0.8]}><Ram /></Piece>
      <Piece part="gpu" dir={[-0.5, 1.3, 1.6]}><Gpu /></Piece>
      <Piece part="ssd" dir={[1.6, 0.8, 1.3]}><Ssd /></Piece>
    </group>
  )
}

/** The exploded 3D PC. `paused` freezes rendering (window hidden / game running). */
export function PcRig({ paused, height }: { paused: boolean; height?: number }) {
  return (
    <div style={{ height: height ?? '100%' }} className="relative w-full">
      <Canvas frameloop={paused ? 'never' : 'always'} dpr={[1, 1.5]} camera={{ position: [0, 3.4, 8.6], fov: 38 }} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}>
        <ambientLight intensity={0.25} />
        <directionalLight position={[4, 8, 4]} intensity={1.8} />
        <directionalLight position={[-5, 3, 5]} intensity={0.6} color="#aab4ff" />
        <pointLight position={[-4, 2, -3]} color={ACCENT} intensity={30} distance={14} />
        <Environment resolution={128}>
          <Lightformer intensity={2.5} position={[0, 5, -6]} scale={[10, 2, 1]} />
          <Lightformer intensity={1.6} position={[0, 6, 3]} rotation-x={Math.PI / 2} scale={[8, 4, 1]} />
          <Lightformer intensity={1} position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[6, 1, 1]} color={ACCENT} />
          <Lightformer intensity={1.4} position={[6, 1, 2]} rotation-y={-Math.PI / 2} scale={[6, 1, 1]} />
        </Environment>
        <Float speed={1.2} rotationIntensity={0.05} floatIntensity={0.25}>
          <Rig />
        </Float>
        <EffectComposer multisampling={0}>
          <Bloom intensity={1.0} luminanceThreshold={0.8} luminanceSmoothing={0.2} mipmapBlur />
          <Vignette darkness={0.6} offset={0.25} />
        </EffectComposer>
      </Canvas>
    </div>
  )
}
