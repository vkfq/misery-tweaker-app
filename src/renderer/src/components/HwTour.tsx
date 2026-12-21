import { motion } from 'framer-motion'
import gsap from 'gsap'
import { useEffect, useMemo, useRef, useState } from 'react'
import { PcRig } from '../gl/PcRig'
import { bus, EXPLODE, PART_BASE, PART_DIR, type Part } from '../gl/bus'
import { lenisRef } from '../lenisRef'
import { useApp } from '../state'
import { blip } from './Fx'
import { HW_FALLBACK, type HwInfo } from '../../../shared/hardware'

/* ---------- real hardware (detected once in the main process) ---------- */
let hwCache: HwInfo | null = null
function useHw(): { hw: HwInfo; real: boolean } {
  const [hw, setHw] = useState<HwInfo | null>(hwCache)
  useEffect(() => {
    if (hwCache) return
    window.misery?.hw?.get().then((r) => { if (r) { hwCache = r; setHw(r) } }).catch(() => {})
  }, [])
  return { hw: hw ?? HW_FALLBACK, real: !!hw }
}

/* ---------- chapters: one camera pose per beat ---------- */
interface Pose { part?: Part; explode: number; target: [number, number, number]; dist: number; az: number; el: number; fov: number; yaw: number; pitch: number; spin: number; ox: number; side: 'left' | 'right' | 'center'; roll: number }
const at = (p: Part, e: number): [number, number, number] => PART_BASE[p].map((v, i) => v + PART_DIR[p][i] * EXPLODE * e) as [number, number, number]
const POSES: Pose[] = [
  { explode: 0, target: [0, 0.5, 0], dist: 10.4, az: 0.5, el: 0.3, fov: 38, yaw: 0.6, pitch: 0.34, spin: 0.12, ox: 0, side: 'center', roll: 0 },
  { explode: 1, target: [0, 1.25, 0.1], dist: 15.5, az: 0.5, el: 0.3, fov: 38, yaw: 0.6, pitch: 0.26, spin: 0.05, ox: 0, side: 'center', roll: -0.04 },
  { part: 'cpu', explode: 1, target: at('cpu', 1), dist: 6.4, az: 0.5, el: 0.5, fov: 28, yaw: 0, pitch: 0, spin: 0, ox: -0.12, side: 'left', roll: 0.05 },
  { part: 'ram', explode: 1, target: at('ram', 1), dist: 8.4, az: Math.PI / 2 - 0.3, el: 0.14, fov: 28, yaw: 0, pitch: 0, spin: 0, ox: 0.12, side: 'right', roll: -0.05 },
  { part: 'gpu', explode: 1, target: at('gpu', 1), dist: 11.5, az: 0.25, el: 1.0, fov: 28, yaw: 0, pitch: 0, spin: 0, ox: -0.1, side: 'left', roll: 0.04 },
  { part: 'ssd', explode: 1, target: at('ssd', 1), dist: 6.4, az: 0.2, el: 1.05, fov: 28, yaw: 0, pitch: 0, spin: 0, ox: 0.1, side: 'right', roll: -0.05 },
  { explode: 0, target: [0, 0.3, 0], dist: 12, az: 0.35, el: 1.0, fov: 30, yaw: 0, pitch: 0, spin: 0, ox: -0.12, side: 'left', roll: 0.03 }
]
const PARTS: Part[] = ['cpu', 'ram', 'gpu', 'ssd', 'board']
const TAU = Math.PI * 2

function applyPose(c: Pose) {
  Object.assign(bus.cam, { tx: c.target[0], ty: c.target[1], tz: c.target[2], dist: c.dist, az: c.az, el: c.el, fov: c.fov, yaw: c.yaw, pitch: c.pitch, spin: c.spin, ox: c.ox, roll: 0 })
  bus.explode = c.explode
  for (const p of PARTS) bus.focus[p] = c.part === p ? 1 : 0
}

function play(i: number, instant: boolean) {
  const c = POSES[i], cam = bus.cam
  gsap.killTweensOf([bus, cam, bus.focus])
  if (instant) return applyPose(c)
  cam.spin = 0
  const mid = Math.max(cam.dist, c.dist) * 1.14 + 1
  const yaw = c.yaw + Math.round((cam.yaw - c.yaw) / TAU) * TAU
  const tl = gsap.timeline({ defaults: { duration: 1.7, ease: 'power3.inOut' }, onComplete: () => { cam.spin = c.spin } })
  tl.to(bus, { explode: c.explode, duration: 1.9, ease: 'expo.inOut' }, 0)
    .to(cam, { tx: c.target[0], ty: c.target[1], tz: c.target[2], az: c.az, el: c.el, fov: c.fov, ox: c.ox, yaw, pitch: c.pitch }, 0)
    .to(cam, { keyframes: [{ dist: mid, duration: 0.85, ease: 'power2.in' }, { dist: c.dist, duration: 0.85, ease: 'power2.out' }] }, 0)
    .to(cam, { keyframes: [{ roll: c.roll, duration: 0.85, ease: 'sine.in' }, { roll: 0, duration: 0.85, ease: 'sine.out' }] }, 0)
  for (const p of PARTS) tl.to(bus.focus, { [p]: c.part === p ? 1 : 0, duration: 1.2, ease: 'power2.inOut' }, 0.2)
  bus.pulse = 1
  blip('boom')
}

/* ---------- copy ---------- */
const fmtGB = (n: number) => `${n} GB`
function chapterCopy(i: number, hw: HwInfo): { k: string; title: string; rows: [string, string][]; desc: string } {
  switch (i) {
    case 0: return { k: 'SEU PC', title: 'Por dentro', rows: [], desc: `${hw.cpu.name} · ${hw.gpu.name} · ${fmtGB(hw.ram.totalGB)}. Role para desmontar.` }
    case 1: return { k: 'DESMONTADO', title: 'Peça por peça', rows: [], desc: 'Cada tweak do Modo Agressivo mira uma destas peças.' }
    case 2: return { k: 'CPU', title: hw.cpu.name, rows: [['Núcleos / threads', `${hw.cpu.cores} / ${hw.cpu.threads}`], ['Clock base', `${hw.cpu.ghz.toFixed(2)} GHz`]], desc: 'VBS, mitigações, core parking e prioridade: cada ciclo vai pro jogo.' }
    case 3: return { k: 'MEMÓRIA', title: `${fmtGB(hw.ram.totalGB)} ${hw.ram.type}`, rows: [['Módulos', hw.ram.sizesGB.map((s) => `${s} GB`).join(' + ')], ['Velocidade', hw.ram.speed ? `${hw.ram.speed} MT/s` : '—'], ['Fabricante', hw.ram.vendor || '—']], desc: 'SysMain, indexação e apps em segundo plano saem da frente.' }
    case 4: return { k: 'GPU', title: hw.gpu.name, rows: [['VRAM', hw.gpu.vramGB ? fmtGB(hw.gpu.vramGB) : '—'], ['Driver', hw.gpu.driver || '—']], desc: 'HAGS, Game Mode e Game DVR desligado.' }
    case 5: return { k: 'ARMAZENAMENTO', title: hw.disk.name, rows: [['Tipo', hw.disk.kind], ['Capacidade', `${hw.disk.sizeGB} GB`]], desc: 'Sem hibernação, sem Update baixando no meio da partida.' }
    default: return { k: 'PLACA-MÃE', title: hw.board.model || 'Placa-mãe', rows: [['Fabricante', hw.board.vendor || '—']], desc: 'Telemetria fora do caminho. Tudo no lugar, tudo pro jogo.' }
  }
}

/* ---------- the section: scroll-locked chapters ---------- */
export function HwTour({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const { hw, real } = useHw()
  const reduce = useApp((s) => s.reduceMotion)
  const [chapter, setChapter] = useState(0)
  const [h, setH] = useState(0)
  const instant = useRef(false)
  instant.current = reduce

  useEffect(() => { applyPose(POSES[0]); return () => { gsap.killTweensOf([bus, bus.cam, bus.focus]); applyPose(POSES[0]) } }, [])

  useEffect(() => {
    const el = ref.current
    const scroller = el?.closest('main') as HTMLElement | null
    if (!el || !scroller) return
    let locked = false, ch = 0, busyUntil = 0, exitUntil = 0, lastY = scroller.scrollTop, raf = 0, lastWheel = 0, lastMag = 0, touchY = 0
    const now = () => performance.now()
    const secTop = () => el.getBoundingClientRect().top - scroller.getBoundingClientRect().top
    const freeze = (on: boolean) => {
      const l = lenisRef.current
      if (l) { if (on) l.stop(); else l.start() } else scroller.style.overflow = on ? 'hidden' : ''
    }
    const goY = (y: number, dur: number, done?: () => void) => {
      const l = lenisRef.current
      if (l) l.scrollTo(y, { duration: dur, force: true, lock: !!done, onComplete: done })
      else { scroller.scrollTo({ top: y, behavior: instant.current ? 'auto' : 'smooth' }); if (done) setTimeout(done, dur * 1000) }
    }
    const enter = (start: number) => {
      locked = true; ch = start; setChapter(start); play(start, instant.current)
      busyUntil = now() + 1100
      goY(scroller.scrollTop + secTop(), 0.8, () => freeze(true))
    }
    const exit = (dir: 1 | -1) => {
      locked = false; freeze(false); exitUntil = now() + 1500
      const abs = scroller.scrollTop + secTop()
      goY(dir > 0 ? abs + el.offsetHeight + 8 : abs - scroller.clientHeight * 0.55, 0.9)
    }
    const step = (d: 1 | -1) => {
      const n = ch + d
      busyUntil = now() + 1150
      if (n < 0) return exit(-1)
      if (n >= POSES.length) return exit(1)
      ch = n; setChapter(n); play(n, instant.current)
    }
    const jump = (n: number) => { if (!locked || n === ch) return; ch = n; busyUntil = now() + 900; setChapter(n); play(n, instant.current) }
    ;(el as HTMLElement & { _jump?: (n: number) => void })._jump = jump

    const onScroll = () => {
      raf = 0
      const y = scroller.scrollTop, dir = Math.sign(y - lastY)
      lastY = y
      if (locked || dir === 0 || now() < exitUntil) return
      const top = secTop(), H = scroller.clientHeight
      if (dir > 0 && top <= H * 0.38 && top > -H * 0.7) enter(0)
      else if (dir < 0 && top >= -H * 0.38 && top < H * 0.7) enter(POSES.length - 1)
    }
    const onScrollEv = () => { if (!raf) raf = requestAnimationFrame(onScroll) }
    const onWheel = (e: WheelEvent) => {
      if (!locked) return
      e.preventDefault()
      const t = now(), mag = Math.abs(e.deltaY)
      const fresh = t - lastWheel > 140 || mag > lastMag * 1.5
      lastWheel = t; lastMag = mag
      if (t < busyUntil || !fresh || mag < 3) return
      step(e.deltaY > 0 ? 1 : -1)
    }
    const onKey = (e: KeyboardEvent) => {
      if (!locked || now() < busyUntil) return
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); step(1) }
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); step(-1) }
    }
    const onTouchStart = (e: TouchEvent) => { touchY = e.touches[0].clientY }
    const onTouchEnd = (e: TouchEvent) => {
      if (!locked || now() < busyUntil) return
      const dy = touchY - e.changedTouches[0].clientY
      if (Math.abs(dy) > 40) step(dy > 0 ? 1 : -1)
    }
    const ro = new ResizeObserver(() => setH(scroller.clientHeight))
    ro.observe(scroller)
    setH(scroller.clientHeight)
    scroller.addEventListener('scroll', onScrollEv, { passive: true })
    scroller.addEventListener('wheel', onWheel, { passive: false, capture: true })
    scroller.addEventListener('touchstart', onTouchStart, { passive: true })
    scroller.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('keydown', onKey)
    return () => {
      scroller.removeEventListener('scroll', onScrollEv)
      scroller.removeEventListener('wheel', onWheel, { capture: true })
      scroller.removeEventListener('touchstart', onTouchStart)
      scroller.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('keydown', onKey)
      cancelAnimationFrame(raf); ro.disconnect()
      if (locked) freeze(false)
    }
  }, [])

  const jump = (n: number) => (ref.current as (HTMLDivElement & { _jump?: (n: number) => void }) | null)?._jump?.(n)
  const copies = useMemo(() => POSES.map((_, i) => chapterCopy(i, hw)), [hw])

  return (
    <section ref={ref} className="relative" style={{ height: h ? `${h}px` : '85vh' }}>
      <div className="absolute inset-y-0 -left-8 -right-8 [mask-image:radial-gradient(ellipse_80%_75%_at_50%_50%,#000_55%,transparent)]"><PcRig paused={paused} hw={hw} /></div>
      <div className="pointer-events-none absolute inset-0">
        {copies.map((c, i) => {
          const side = POSES[i].side, on = chapter === i
          return (
            <motion.div key={i} initial={false} animate={on ? 'in' : 'out'}
              variants={{ out: { opacity: 0, x: side === 'left' ? -28 : side === 'right' ? 28 : 0, y: side === 'center' ? 16 : 0, transition: { duration: 0.35 } }, in: { opacity: 1, x: 0, y: 0, transition: { delay: 0.75, duration: 0.7, ease: [0.16, 1, 0.3, 1], staggerChildren: 0.07, delayChildren: 0.8 } } }}
              className={`absolute w-[340px] ${side === 'left' ? 'left-2 top-1/2 -translate-y-1/2' : side === 'right' ? 'right-12 top-1/2 -translate-y-1/2 text-right' : i === 0 ? 'bottom-10 left-2' : 'left-1/2 top-6 -translate-x-1/2 text-center'}`}>
              <motion.div variants={{ out: { opacity: 0 }, in: { opacity: 1 } }} className="num text-[10px] tracking-[0.3em] text-[#ff2a3d]">{c.k} ·· {String(i + 1).padStart(2, '0')}/{String(POSES.length).padStart(2, '0')}</motion.div>
              <motion.div variants={{ out: { opacity: 0, y: 14 }, in: { opacity: 1, y: 0 } }} className="mt-2 font-display text-[30px] font-bold uppercase leading-[1.02] tracking-tight">{c.title}</motion.div>
              {c.rows.length > 0 && (
                <motion.div variants={{ out: { opacity: 0 }, in: { opacity: 1 } }} className="mt-4 space-y-1.5 border-y border-line py-3">
                  {c.rows.map(([k, v]) => (
                    <div key={k} className={`flex items-baseline gap-4 ${side === 'right' ? 'flex-row-reverse' : ''} justify-between`}>
                      <span className="label text-[9px] text-fg-3">{k}</span><span className="num text-[13px] text-fg">{v}</span>
                    </div>
                  ))}
                </motion.div>
              )}
              <motion.div variants={{ out: { opacity: 0, y: 14 }, in: { opacity: 1, y: 0 } }} className="mt-3 text-[13px] leading-relaxed text-fg-2">{c.desc}</motion.div>
              {i === 2 && !real && <div className="num mt-3 text-[9px] uppercase tracking-[0.2em] text-fg-3">modelo de exemplo · hardware não detectado</div>}
            </motion.div>
          )
        })}
        {/* transition sweep */}
        <motion.div key={chapter} initial={{ scaleX: 0, opacity: 1 }} animate={{ scaleX: 1, opacity: 0 }} transition={{ duration: 1.1, ease: [0.76, 0, 0.24, 1], opacity: { delay: 0.7, duration: 0.4 } }}
          className="absolute left-0 right-0 top-0 h-px origin-left bg-[#ff2a3d] shadow-[0_0_14px_#ff2a3d]" />
        {/* chapter rail */}
        <div className="pointer-events-auto absolute right-1 top-1/2 flex -translate-y-1/2 flex-col gap-3">
          {POSES.map((_, i) => (
            <button key={i} data-hover onClick={() => jump(i)} aria-label={`Capítulo ${i + 1}`} className="group grid h-4 w-4 place-items-center">
              <span className={`block rounded-full transition-all duration-500 ${chapter === i ? 'h-3 w-1 bg-[#ff2a3d] shadow-[0_0_10px_#ff2a3d]' : 'h-1 w-1 bg-fg-3 group-hover:bg-fg'}`} />
            </button>
          ))}
        </div>
        <motion.div animate={{ opacity: chapter === 0 ? 1 : 0 }} className="absolute bottom-4 left-1/2 -translate-x-1/2 text-center">
          <div className="label text-[9px] text-fg-3">role para desmontar</div>
          <div className="mx-auto mt-2 h-8 w-px animate-pulse bg-gradient-to-b from-fg/60 to-transparent" />
        </motion.div>
      </div>
    </section>
  )
}
