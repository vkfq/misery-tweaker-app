import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode, type PointerEvent } from 'react'
import { useApp } from '../state'

/** Letter-by-letter reveal (masked rise + blur-free fade). */
export function Reveal({ text, className = '', delay = 0, stagger = 0.028 }: { text: string; className?: string; delay?: number; stagger?: number }) {
  return (
    <span className={`inline-block ${className}`} aria-label={text}>
      {text.split(' ').map((w, wi, arr) => (
        <span key={wi} className="inline-block overflow-hidden pb-[0.08em] pt-[0.32em] -mt-[0.32em] align-bottom">
          {[...w].map((ch, ci) => (
            <motion.span
              key={ci}
              aria-hidden
              className="inline-block"
              initial={{ y: '110%', opacity: 0 }}
              animate={{ y: '0%', opacity: 1 }}
              transition={{ delay: delay + (arr.slice(0, wi).join('').length + ci) * stagger, type: 'spring', stiffness: 260, damping: 26 }}
            >
              {ch}
            </motion.span>
          ))}
          {wi < arr.length - 1 && <span className="inline-block">&nbsp;</span>}
        </span>
      ))}
    </span>
  )
}

/** Card that tilts toward the cursor in 3D. */
export function Tilt({ children, className = '', max = 8 }: { children: ReactNode; className?: string; max?: number }) {
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const sx = useSpring(rx, { stiffness: 220, damping: 20 })
  const sy = useSpring(ry, { stiffness: 220, damping: 20 })
  const glareX = useTransform(sy, [-max, max], ['0%', '100%'])
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    ry.set(((e.clientX - r.left) / r.width - 0.5) * 2 * max)
    rx.set(-((e.clientY - r.top) / r.height - 0.5) * 2 * max)
  }
  return (
    <div style={{ perspective: 900 }} className={className}>
      <motion.div
        onPointerMove={onMove}
        onPointerLeave={() => { rx.set(0); ry.set(0) }}
        style={{ rotateX: sx, rotateY: sy, transformStyle: 'preserve-3d' }}
        className="relative h-full"
      >
        {children}
        <motion.div
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-60 mix-blend-overlay"
          style={{ background: useTransform(glareX, (x) => `linear-gradient(105deg, transparent 30%, rgba(255,255,255,.12) ${x}, transparent 70%)`) }}
        />
      </motion.div>
    </div>
  )
}

/** Wrapper that pulls its child toward the cursor. */
export function Magnetic({ children, strength = 0.35, className = '' }: { children: ReactNode; strength?: number; className?: string }) {
  const x = useSpring(0, { stiffness: 300, damping: 18 })
  const y = useSpring(0, { stiffness: 300, damping: 18 })
  return (
    <motion.div
      className={`inline-block ${className}`}
      style={{ x, y }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        x.set((e.clientX - r.left - r.width / 2) * strength)
        y.set((e.clientY - r.top - r.height / 2) * strength)
      }}
      onPointerLeave={() => { x.set(0); y.set(0) }}
    >
      {children}
    </motion.div>
  )
}

/** Custom cursor: precise dot + lagging ring that grows over interactive elements. */
export function Cursor() {
  const reduce = useApp((s) => s.reduceMotion)
  const x = useMotionValue(-100), y = useMotionValue(-100)
  const rx = useSpring(x, { stiffness: 500, damping: 40, mass: 0.5 })
  const ry = useSpring(y, { stiffness: 500, damping: 40, mass: 0.5 })
  const [hover, setHover] = useState(false)
  const [down, setDown] = useState(false)
  useEffect(() => {
    if (reduce) return
    document.documentElement.classList.add('fx-cursor')
    const mv = (e: globalThis.PointerEvent) => {
      x.set(e.clientX); y.set(e.clientY)
      const el = e.target as HTMLElement | null
      setHover(!!el?.closest('button, a, input, [role="button"], [data-hover]'))
    }
    const d = () => setDown(true), u = () => setDown(false)
    window.addEventListener('pointermove', mv, { passive: true })
    window.addEventListener('pointerdown', d)
    window.addEventListener('pointerup', u)
    return () => {
      document.documentElement.classList.remove('fx-cursor')
      window.removeEventListener('pointermove', mv)
      window.removeEventListener('pointerdown', d)
      window.removeEventListener('pointerup', u)
    }
  }, [reduce, x, y])
  if (reduce) return null
  return (
    <div className="pointer-events-none fixed inset-0 z-[200]">
      <motion.div className="absolute -ml-[3px] -mt-[3px] h-[6px] w-[6px] rounded-full bg-white mix-blend-difference" style={{ x, y }} />
      <motion.div
        className="absolute rounded-full border border-white/70 mix-blend-difference"
        style={{ x: rx, y: ry, translateX: '-50%', translateY: '-50%' }}
        animate={{ width: hover ? 44 : 26, height: hover ? 44 : 26, opacity: down ? 0.4 : 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 28 }}
      />
    </div>
  )
}

// ---------- optional UI sounds (WebAudio, no files) ----------
let ctx: AudioContext | null = null
export function blip(kind: 'tick' | 'ok' | 'fail' | 'charge' | 'boom' = 'tick', amount = 0): void {
  if (localStorage.getItem('misery.sounds') !== '1') return
  ctx ??= new AudioContext()
  const t = ctx.currentTime
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.connect(g).connect(ctx.destination)
  const cfg = {
    tick: { f: 1800, d: 0.03, v: 0.03, type: 'square' },
    ok: { f: 880, d: 0.09, v: 0.05, type: 'sine' },
    fail: { f: 180, d: 0.18, v: 0.06, type: 'sawtooth' },
    charge: { f: 120 + amount * 500, d: 0.06, v: 0.025, type: 'sawtooth' },
    boom: { f: 70, d: 0.6, v: 0.12, type: 'sine' }
  }[kind]
  o.type = cfg.type as OscillatorType
  o.frequency.setValueAtTime(cfg.f, t)
  if (kind === 'boom') o.frequency.exponentialRampToValueAtTime(30, t + cfg.d)
  g.gain.setValueAtTime(cfg.v, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + cfg.d)
  o.start(t)
  o.stop(t + cfg.d)
}

/** Smooth number counting from `from` to `to` once mounted. */
export function CountUp({ from, to, suffix = '', duration = 1.6, className = '' }: { from: number; to: number; suffix?: string; duration?: number; className?: string }) {
  const [v, setV] = useState(from)
  const raf = useRef(0)
  useEffect(() => {
    const t0 = performance.now()
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / (duration * 1000))
      const e = 1 - Math.pow(1 - k, 4)
      setV(from + (to - from) * e)
      if (k < 1) raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf.current)
  }, [from, to, duration])
  return <span className={`num ${className}`}>{Math.round(v).toLocaleString('pt-BR')}{suffix}</span>
}
