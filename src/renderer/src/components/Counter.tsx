import { animate, useMotionValue, useTransform, motion } from 'framer-motion'
import { useEffect, useState } from 'react'

/** Smoothly interpolated integer readout. */
export function Counter({ value, className = '' }: { value: number; className?: string }) {
  const mv = useMotionValue(value)
  const text = useTransform(mv, (v) => Math.round(v).toString())
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.6, ease: 'easeOut' })
    return () => c.stop()
  }, [value, mv])
  return <motion.span className={`num ${className}`}>{text}</motion.span>
}

export function useUptime(since: number): string {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const s = Math.floor((now - since) / 1000)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`
}
