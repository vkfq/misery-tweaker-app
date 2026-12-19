import { motion } from 'framer-motion'
import { useEffect, useRef } from 'react'

/** Intro: thousands of particles fly in and assemble the cross + MISERY wordmark, then a red flash. */
export function Splash() {
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = cv.current!
    const g = c.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const W = window.innerWidth, H = window.innerHeight
    c.width = W * dpr; c.height = H * dpr
    g.scale(dpr, dpr)
    let raf = 0
    let alive = true
    type P = { x: number; y: number; tx: number; ty: number; d: number; s: number; r: boolean }
    const pts: P[] = []
    const load = (src: string) => new Promise<HTMLImageElement>((res) => { const i = new Image(); i.onload = () => res(i); i.src = src })
    Promise.all([load('./cross.png'), load('./logo.png')]).then(([cross, logo]) => {
      if (!alive) return
      const off = document.createElement('canvas')
      const o = off.getContext('2d', { willReadFrequently: true })!
      const sample = (img: HTMLImageElement, w: number, cx: number, cy: number, step: number, red: boolean) => {
        const h = (img.height / img.width) * w
        off.width = Math.ceil(w); off.height = Math.ceil(h)
        o.clearRect(0, 0, off.width, off.height)
        o.drawImage(img, 0, 0, w, h)
        const data = o.getImageData(0, 0, off.width, off.height).data
        for (let y = 0; y < off.height; y += step) for (let x = 0; x < off.width; x += step) {
          if (data[(y * off.width + x) * 4 + 3] > 110) {
            const a = Math.random() * Math.PI * 2, R = Math.max(W, H) * (0.6 + Math.random() * 0.6)
            pts.push({ x: W / 2 + Math.cos(a) * R, y: H / 2 + Math.sin(a) * R, tx: cx - w / 2 + x, ty: cy - h / 2 + y, d: Math.random() * 0.5, s: 0.8 + Math.random() * 1.2, r: red && Math.random() < 0.25 })
          }
        }
      }
      sample(cross, 150, W / 2, H / 2 - 90, 3, true)
      sample(logo, Math.min(420, W * 0.4), W / 2, H / 2 + 50, 3, false)
      const t0 = performance.now()
      const frame = (now: number) => {
        const t = (now - t0) / 1000
        g.clearRect(0, 0, W, H)
        g.globalCompositeOperation = 'lighter'
        for (const p of pts) {
          const k = Math.min(1, Math.max(0, (t - p.d) / 1.3))
          const e = 1 - Math.pow(1 - k, 4)
          const x = p.x + (p.tx - p.x) * e, y = p.y + (p.ty - p.y) * e
          const settle = k >= 1 ? 0.75 + Math.sin(t * 6 + p.tx * 0.05) * 0.25 : 0.5 + k * 0.5
          g.fillStyle = p.r ? `rgba(255,42,61,${settle})` : `rgba(240,242,248,${settle})`
          g.fillRect(x, y, p.s * (k < 1 ? 1.6 : 1.2), p.s * (k < 1 ? 1.6 : 1.2))
          if (k < 1 && k > 0.02) { g.fillStyle = p.r ? 'rgba(255,42,61,.12)' : 'rgba(255,255,255,.08)'; g.fillRect(x - (p.tx - p.x) * 0.03, y - (p.ty - p.y) * 0.03, 1, 1) }
        }
        if (alive) raf = requestAnimationFrame(frame)
      }
      raf = requestAnimationFrame(frame)
    })
    return () => { alive = false; cancelAnimationFrame(raf) }
  }, [])

  return (
    <motion.div
      className="hud-grid fixed inset-0 z-[100] overflow-hidden bg-ob-0"
      exit={{ opacity: 0, scale: 1.06, filter: 'blur(8px)' }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      <canvas ref={cv} className="absolute inset-0 h-full w-full" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-transparent via-white/[0.04] to-transparent [animation:scan_2.2s_linear_infinite]" />
      {/* red flash once assembled */}
      <motion.div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(255,42,61,.35),transparent_55%)]" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 1, 0.25] }} transition={{ duration: 2.6, times: [0, 0.62, 0.7, 1] }} />
      <motion.div className="absolute bottom-16 left-1/2 h-px w-56 -translate-x-1/2 origin-left bg-fg/40" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 2.4, ease: 'easeInOut' }} />
      <motion.div className="num absolute bottom-10 left-1/2 -translate-x-1/2 text-[10px] tracking-[0.4em] text-fg-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}>INITIALIZING</motion.div>
    </motion.div>
  )
}
