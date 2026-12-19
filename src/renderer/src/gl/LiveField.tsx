import { Canvas, useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { bus, MODE_RGB } from './bus'

const vert = /* glsl */ `
uniform float uTime;
uniform vec2 uMouse;
uniform float uCharge;
uniform float uPulse;
attribute float aSeed;
varying float vGlow;
varying float vFade;

// cheap 3D hash noise
float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){
  vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i+vec3(0,0,0)),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}

void main(){
  vec3 p = position;
  float t = uTime*0.12;
  float n = noise(vec3(p.x*0.35, p.z*0.35 + t, t*0.6));
  p.y += (n-0.5)*1.6 + sin(p.x*0.4 + uTime*0.5)*0.12;
  // charge: field tightens into a vortex and rises
  float r = length(p.xz);
  float ang = uCharge*1.8/(1.0+r*0.25);
  p.xz = mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*p.xz;
  p.y += uCharge*(1.2 - r*0.08) * (0.6+aSeed*0.8);
  // shockwave ring from the centre on every applied tweak
  float age = uTime - uPulse;
  float ring = exp(-pow(r - age*9.0, 2.0)*0.6) * exp(-age*1.2);
  p.y += ring*1.4;

  vec4 mv = modelViewMatrix*vec4(p,1.0);
  vec4 clip = projectionMatrix*mv;
  // mouse lens: points near the cursor swell and glow
  vec2 ndc = clip.xy/clip.w;
  float md = length(ndc - uMouse);
  float lens = smoothstep(0.35, 0.0, md);
  vGlow = lens + ring + uCharge*0.6;
  vFade = smoothstep(-34.0, -6.0, mv.z) * smoothstep(0.0, -3.0, mv.z);
  gl_PointSize = (2.2 + aSeed*2.0 + lens*5.0 + ring*3.0) * (14.0 / -mv.z);
  gl_Position = clip;
}`

const frag = /* glsl */ `
uniform vec3 uColor;
varying float vGlow;
varying float vFade;
void main(){
  vec2 c = gl_PointCoord-0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.0, d);
  vec3 col = mix(vec3(0.55,0.58,0.66), uColor, clamp(vGlow,0.0,1.0)*0.85 + 0.15);
  gl_FragColor = vec4(col*(0.55+vGlow*1.4), a*vFade*(0.5+vGlow*0.8));
}`

function Field() {
  const mat = useRef<THREE.ShaderMaterial>(null)
  const geo = useMemo(() => {
    const W = 150, H = 90, sx = 0.42
    const pos = new Float32Array(W * H * 3)
    const seed = new Float32Array(W * H)
    for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
      const k = i * H + j
      pos[k * 3] = (i - W / 2) * sx + (Math.random() - 0.5) * 0.2
      pos[k * 3 + 1] = 0
      pos[k * 3 + 2] = (j - H / 2) * sx + (Math.random() - 0.5) * 0.2
      seed[k] = Math.random()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    return g
  }, [])
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uMouse: { value: new THREE.Vector2() }, uCharge: { value: 0 }, uPulse: { value: -99 },
    uColor: { value: new THREE.Color(...MODE_RGB.idle) }
  }), [])
  const target = useMemo(() => new THREE.Color(), [])

  useFrame((s, dt) => {
    const u = uniforms
    u.uTime.value = s.clock.elapsedTime
    u.uMouse.value.x += (bus.mouse.x - u.uMouse.value.x) * 0.08
    u.uMouse.value.y += (bus.mouse.y - u.uMouse.value.y) * 0.08
    u.uCharge.value += (bus.charge - u.uCharge.value) * Math.min(1, dt * 6)
    if (bus.pulse > 0) { u.uPulse.value = s.clock.elapsedTime; bus.pulse = 0 }
    target.setRGB(...MODE_RGB[bus.mode])
    u.uColor.value.lerp(target, Math.min(1, dt * 2.5))
    s.camera.position.x += (bus.mouse.x * 1.2 - s.camera.position.x) * 0.03
    s.camera.lookAt(0, -1, -6)
  })

  return (
    <points geometry={geo}>
      <shaderMaterial ref={mat} vertexShader={vert} fragmentShader={frag} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  )
}

/** Living WebGL particle terrain behind the whole app. Stops rendering when paused. */
export function LiveField({ paused }: { paused: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0">
      <Canvas
        frameloop={paused ? 'never' : 'always'}
        dpr={[1, 1.25]}
        gl={{ antialias: false, alpha: true, powerPreference: 'high-performance' }}
        camera={{ position: [0, 3.2, 9], fov: 55, near: 0.1, far: 60 }}
      >
        <Field />
      </Canvas>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_120%,transparent_20%,#09090b_75%)]" />
    </div>
  )
}
