import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Float, Lightformer, RoundedBox } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import { useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { ACCENT, bus, type Part } from './bus'
import boardUrl from '../assets/tex/board.webp'
import brushedUrl from '../assets/tex/brushed.webp'
import cpuUrl from '../assets/tex/cpu.webp'
import fanUrl from '../assets/tex/fan.webp'
import gpuUrl from '../assets/tex/gpu.webp'
import ramUrl from '../assets/tex/ram.webp'
import ssdUrl from '../assets/tex/ssd.webp'

const accent = new THREE.Color(ACCENT)

/* ---------- textures (generated art in assets/tex) ---------- */
const loader = new THREE.TextureLoader()
const img = (url: string, srgb = true) => {
  const t = loader.load(url)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
const BW = 4.4, BD = 4.8
const boardTex = img(boardUrl), cpuTex = img(cpuUrl), fanTex = img(fanUrl), gpuTex = img(gpuUrl), ramTex = img(ramUrl), ssdTex = img(ssdUrl)
const brushedTex = img(brushedUrl, false)
brushedTex.wrapS = brushedTex.wrapT = THREE.RepeatWrapping

const tex = (map: THREE.Texture, metalness = 0.4, roughness = 0.5) => new THREE.MeshStandardMaterial({ map, metalness, roughness, transparent: map === fanTex || map === cpuTex })
const boardM = tex(boardTex, 0.3, 0.55), cpuM = tex(cpuTex, 0.8, 0.4), fanM = tex(fanTex, 0.2, 0.6), gpuM = tex(gpuTex, 0.5, 0.5), ramM = tex(ramTex, 0.5, 0.5), ssdM = tex(ssdTex, 0.4, 0.5)

/* ---------- materials ---------- */
const brushed = (color: string, metalness = 0.95, roughness = 0.6) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, map: brushedTex, roughnessMap: brushedTex })
const silverM = brushed('#b8bcc6')
const darkM = brushed('#2b2d34', 0.85, 0.95)
const goldM = new THREE.MeshStandardMaterial({ color: '#c9a24b', metalness: 1, roughness: 0.28 })
const slotM = new THREE.MeshStandardMaterial({ color: '#17181d', metalness: 0.2, roughness: 0.55 })
const pcb = new THREE.MeshStandardMaterial({ color: '#0b0d10', metalness: 0.35, roughness: 0.5 })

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
      <mesh position={[0, 0.0405, 0]} rotation={[-Math.PI / 2, 0, 0]} material={boardM}><planeGeometry args={[BW, BD]} /></mesh>
      {/* glowing edge strip (lit by tweak steps) */}
      <mesh position={[0, 0.045, 2.37]} material={m}><boxGeometry args={[BW - 0.3, 0.008, 0.02]} /></mesh>
      <mesh position={[-2.17, 0.045, 0]} material={m}><boxGeometry args={[0.02, 0.008, BD - 0.3]} /></mesh>
      {/* VRM heatsinks */}
      <group position={[-1.0, 0.05, -1.0]}>
        <mesh position={[0, 0.06, 0]} material={darkM}><boxGeometry args={[0.4, 0.12, 1.5]} /></mesh>
        <Fins n={7} size={[0.38, 0.015, 1.48]} pitch={0.04} mat={silverM} pos={[0, 0.14, 0]} />
      </group>
      <group position={[0.2, 0.05, -2.0]}>
        <mesh position={[0, 0.06, 0]} material={darkM}><boxGeometry args={[1.2, 0.12, 0.38]} /></mesh>
        <Fins n={7} size={[1.18, 0.015, 0.36]} pitch={0.04} mat={silverM} pos={[0, 0.14, 0]} />
      </group>
      {/* chipset heatsink */}
      <group position={[1.5, 0.04, 0.3]}>
        <mesh position={[0, 0.04, 0]} material={darkM}><boxGeometry args={[0.6, 0.08, 0.5]} /></mesh>
        <Fins n={4} size={[0.58, 0.012, 0.48]} pitch={0.03} mat={silverM} pos={[0, 0.1, 0]} />
      </group>
      {/* RAM slots (aligned with the board art) */}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[1.06 + i * 0.19, 0.1, -1.0]} material={slotM}><boxGeometry args={[0.09, 0.1, 2.3]} /></mesh>
      ))}
      {/* PCIe x16 slot */}
      <mesh position={[-0.55, 0.08, 1.45]} material={slotM}><boxGeometry args={[1.7, 0.07, 0.14]} /></mesh>
      {/* 24-pin */}
      <mesh position={[2.0, 0.15, -0.45]} material={slotM}><boxGeometry args={[0.2, 0.22, 0.9]} /></mesh>
    </group>
  )
}

function Cpu() {
  const m = useMemo(() => glowMat('#2a2b31'), [])
  const pipes = [-0.42, -0.14, 0.14, 0.42]
  return (
    <group position={[0.05, 0.12, -0.9]}>
      <mesh material={silverM}><boxGeometry args={[1.1, 0.06, 1.1]} /></mesh>
      <mesh position={[0, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]} material={cpuM}><planeGeometry args={[1.1, 1.1]} /></mesh>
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
    <group position={[1.06, 0.45, -1.0]}>
      {[0, 1, 2, 3].map((i) => (
        <group key={i} position={[i * 0.19, 0, 0]}>
          <mesh material={pcb}><boxGeometry args={[0.03, 0.7, 2.2]} /></mesh>
          {/* printed spreader on both sides */}
          {[-1, 1].map((s) => (
            <group key={s}>
              <mesh position={[s * 0.03, 0.02, 0]} material={darkM}><boxGeometry args={[0.025, 0.62, 2.16]} /></mesh>
              <mesh position={[s * 0.0435, 0.02, 0]} rotation={[0, s * (Math.PI / 2), 0]} material={ramM}><planeGeometry args={[2.16, 0.62]} /></mesh>
            </group>
          ))}
          {/* gold contacts */}
          <mesh position={[0, -0.355, 0]} material={goldM}><boxGeometry args={[0.032, 0.03, 2.0]} /></mesh>
          {/* light bar */}
          <mesh position={[0, 0.345, 0]} material={m}><boxGeometry args={[0.07, 0.03, 2.1]} /></mesh>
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
    <group position={[0.19, 0.55, 1.45]}>
      <RoundedBox args={[3.6, 0.42, 1.2]} radius={0.06} material={darkM} />
      {/* printed shroud */}
      <mesh position={[0, 0.2125, 0]} rotation={[-Math.PI / 2, 0, 0]} material={gpuM}><planeGeometry args={[3.6, 1.2]} /></mesh>
      <mesh position={[0, 0.215, -0.6]} material={m}><boxGeometry args={[3.4, 0.006, 0.02]} /></mesh>
      <Fins n={9} size={[0.3, 0.012, 1.1]} pitch={0.035} mat={silverM} pos={[1.7, -0.14, 0]} />
      {/* I/O bracket + PCIe fingers + power plug */}
      <mesh position={[-1.84, -0.02, 0]} material={silverM}><boxGeometry args={[0.03, 0.55, 1.15]} /></mesh>
      <mesh position={[-0.2, -0.24, 0]} material={goldM}><boxGeometry args={[1.7, 0.03, 0.1]} /></mesh>
      <mesh position={[1.3, 0.24, -0.35]} material={slotM}><boxGeometry args={[0.3, 0.1, 0.2]} /></mesh>
      <group ref={fan}>
        {[-0.9, 0.5].map((x) => (
          <group key={x} position={[x, -0.215, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={slotM}><torusGeometry args={[0.45, 0.035, 8, 40]} /></mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={fanM}><planeGeometry args={[1.05, 1.05]} /></mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

function Ssd() {
  const m = useMemo(() => glowMat('#202127'), [])
  return (
    <group position={[0.55, 0.1, 0.3]}>
      <mesh material={pcb}><boxGeometry args={[0.95, 0.03, 0.26]} /></mesh>
      <mesh position={[0, 0.0155, 0]} rotation={[-Math.PI / 2, 0, 0]} material={ssdM}><planeGeometry args={[0.95, 0.26]} /></mesh>
      <mesh position={[0, 0, 0.135]} material={m}><boxGeometry args={[0.9, 0.012, 0.012]} /></mesh>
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
