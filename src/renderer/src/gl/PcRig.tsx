import { Canvas, useFrame } from '@react-three/fiber'
import { Edges, Environment, Float, Lightformer, RoundedBox } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import { useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { ACCENT, bus, type Part } from './bus'

const accent = new THREE.Color(ACCENT)
const silver = '#c9ccd4'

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

const glowMat = (base = '#16161a') => {
  const m = new THREE.MeshStandardMaterial({ color: base, metalness: 0.85, roughness: 0.32, emissive: accent, emissiveIntensity: 0.15 })
  m.userData.glow = true
  return m
}
const metal = new THREE.MeshStandardMaterial({ color: '#1b1b20', metalness: 0.9, roughness: 0.38 })
const pcb = new THREE.MeshStandardMaterial({ color: '#0c0d10', metalness: 0.4, roughness: 0.6 })

function Board() {
  const m = useMemo(() => glowMat('#0d0e12'), [])
  return (
    <group>
      <RoundedBox args={[4.4, 0.08, 4.8]} radius={0.03} material={pcb}><Edges color={silver} threshold={20} /></RoundedBox>
      {/* traces */}
      {Array.from({ length: 14 }, (_, i) => (
        <mesh key={i} position={[-1.9 + i * 0.29, 0.05, 0.9]} material={m}><boxGeometry args={[0.02, 0.01, 2.6]} /></mesh>
      ))}
      <mesh position={[1.7, 0.2, -1.6]} material={metal}><boxGeometry args={[0.6, 0.35, 1.2]} /><Edges color={silver} /></mesh>
    </group>
  )
}

function Cpu() {
  const m = useMemo(() => glowMat('#2a2b31'), [])
  return (
    <group position={[-0.6, 0.12, -1.0]}>
      <mesh material={pcb}><boxGeometry args={[1.1, 0.06, 1.1]} /><Edges color={silver} /></mesh>
      <mesh position={[0, 0.07, 0]} material={m}><boxGeometry args={[0.85, 0.08, 0.85]} /><Edges color={ACCENT} /></mesh>
      {/* cooler fins */}
      {Array.from({ length: 11 }, (_, i) => (
        <mesh key={i} position={[0, 0.5, -0.5 + i * 0.1]} material={metal}><boxGeometry args={[1.2, 0.7, 0.02]} /></mesh>
      ))}
    </group>
  )
}

function Ram() {
  const m = useMemo(() => glowMat('#1c1d22'), [])
  return (
    <group position={[0.75, 0.45, -1.0]}>
      {[0, 1, 2, 3].map((i) => (
        <group key={i} position={[i * 0.2, 0, 0]}>
          <mesh material={pcb}><boxGeometry args={[0.05, 0.75, 1.9]} /><Edges color={silver} /></mesh>
          <mesh position={[0, 0.39, 0]} material={m}><boxGeometry args={[0.07, 0.04, 1.88]} /></mesh>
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
      <RoundedBox args={[3.6, 0.42, 1.2]} radius={0.06} material={metal}><Edges color={silver} threshold={20} /></RoundedBox>
      <mesh position={[0, 0.215, 0]} material={m}><boxGeometry args={[3.5, 0.01, 0.06]} /></mesh>
      <group ref={fan}>
        {[-0.9, 0.9].map((x) => (
          <group key={x} position={[x, -0.22, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={pcb}><torusGeometry args={[0.45, 0.03, 8, 40]} /></mesh>
            {Array.from({ length: 7 }, (_, i) => (
              <mesh key={i} rotation={[0, (i / 7) * Math.PI * 2, 0.35]} position={[0, 0, 0]} material={m}><boxGeometry args={[0.4, 0.01, 0.12]} /></mesh>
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
    <group position={[1.2, 0.1, 1.6]}>
      <mesh material={m}><boxGeometry args={[0.9, 0.06, 0.3]} /><Edges color={ACCENT} /></mesh>
      {[0, 1, 2].map((i) => <mesh key={i} position={[-0.25 + i * 0.25, 0.05, 0]} material={metal}><boxGeometry args={[0.18, 0.03, 0.22]} /></mesh>)}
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
        <ambientLight intensity={0.15} />
        <directionalLight position={[4, 8, 4]} intensity={1.4} />
        <pointLight position={[-4, 2, -3]} color={ACCENT} intensity={30} distance={14} />
        <Environment resolution={64}>
          <Lightformer intensity={2} position={[0, 5, -6]} scale={[10, 2, 1]} />
          <Lightformer intensity={1} position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[6, 1, 1]} color={ACCENT} />
          <Lightformer intensity={1.2} position={[6, 1, 2]} rotation-y={-Math.PI / 2} scale={[6, 1, 1]} />
        </Environment>
        <Float speed={1.2} rotationIntensity={0.05} floatIntensity={0.25}>
          <Rig />
        </Float>
        <EffectComposer multisampling={0}>
          <Bloom intensity={1.1} luminanceThreshold={0.55} luminanceSmoothing={0.2} mipmapBlur />
          <Vignette darkness={0.6} offset={0.25} />
        </EffectComposer>
      </Canvas>
    </div>
  )
}
