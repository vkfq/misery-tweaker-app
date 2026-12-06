import { motion, type HTMLMotionProps } from 'framer-motion'
import { useRef, type MouseEvent, type ReactNode } from 'react'

export const cardIn = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 520, damping: 42, mass: 0.8 } }
} as const

interface Props extends Omit<HTMLMotionProps<'div'>, 'children'> {
  title?: string
  right?: ReactNode
  children?: ReactNode
}

/** Tactical HUD card: L corner brackets, glass, cursor-tracking spotlight. */
export function HudCard({ title, right, children, className = '', ...rest }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const spot = useRef<HTMLDivElement>(null)
  const rect = useRef<DOMRect | null>(null)
  const raf = useRef(0)
  const pos = useRef({ x: 0, y: 0 })
  // Rect is read once on enter (not per mousemove); the spotlight moves via transform in a rAF, so no React renders or layout.
  const onEnter = () => { rect.current = ref.current?.getBoundingClientRect() ?? null }
  const onMove = (e: MouseEvent) => {
    const r = rect.current
    if (!r) return
    pos.current = { x: e.clientX - r.left, y: e.clientY - r.top }
    if (raf.current) return
    raf.current = requestAnimationFrame(() => {
      raf.current = 0
      spot.current?.style.setProperty('transform', `translate3d(${pos.current.x - 240}px, ${pos.current.y - 240}px, 0)`)
    })
  }
  return (
    <motion.div
      ref={ref}
      variants={cardIn}
      onMouseEnter={onEnter}
      onMouseMove={onMove}
      className={`group relative overflow-hidden rounded-md border border-line bg-ob-1/70 p-5 backdrop-blur-md ${className}`}
      {...rest}
    >
      <div
        ref={spot}
        className="pointer-events-none absolute left-0 top-0 h-[480px] w-[480px] opacity-0 transition-opacity duration-150 will-change-transform group-hover:opacity-100"
        style={{ background: 'radial-gradient(240px circle at center, rgba(255,255,255,0.06), transparent 70%)' }}
      />
      <span className="pointer-events-none absolute left-0 top-0 h-2.5 w-2.5 border-l border-t border-fg/70" />
      <span className="pointer-events-none absolute bottom-0 right-0 h-2.5 w-2.5 border-b border-r border-fg/70" />
      {(title || right) && (
        <div className="relative mb-4 flex items-center justify-between">
          {title && <h3 className="label">{title}</h3>}
          {right}
        </div>
      )}
      <div className="relative">{children}</div>
    </motion.div>
  )
}
