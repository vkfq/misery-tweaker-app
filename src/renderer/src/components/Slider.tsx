import { AnimatePresence, motion } from 'framer-motion'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import { useT } from '../i18n'
import { useState } from 'react'
import { SPRING_MICRO } from '../motion'

interface Props {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit: string
  disabled?: boolean
  /** Neutral/default values the thumb magnetically snaps to (within ~2% of the range). */
  detents?: number[]
  /** When set and the value differs, a reset pill appears next to the label. */
  defaultValue?: number
  format?: (v: number) => string
  onChange: (v: number) => void
}

/** Range slider: native 1:1 tracking, spring thumb on grab, live value pill, magnetic detents, −/+ steppers. */
export function Slider({ label, value, min, max, step = 1, unit, disabled, detents, defaultValue, format, onChange }: Props) {
  const [grab, setGrab] = useState(false)
  const t = useT()
  const changed = defaultValue !== undefined && Math.abs(value - defaultValue) > 1e-9
  const clamp = (v: number) => Math.min(max, Math.max(min, Number.isFinite(v) ? v : min))
  const snap = (v: number) => {
    const d = detents?.find((d) => Math.abs(v - d) <= (max - min) * 0.02)
    return d ?? v
  }
  const pct = ((value - min) / (max - min)) * 100
  const shown = format ? format(value) : `${value}${unit}`
  const stepBtn = 'grid h-7 w-7 place-items-center rounded border border-line text-fg-2 transition-colors duration-100 hover:border-white/20 hover:text-fg disabled:opacity-30'
  return (
    <div className={disabled ? 'pointer-events-none opacity-40' : ''}>
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fg-2">{label}</span>
          <AnimatePresence initial={false}>
            {changed && (
              <motion.button
                key="reset"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.08 } }}
                transition={SPRING_MICRO}
                whileTap={{ scale: 0.9 }}
                onClick={() => onChange(defaultValue!)}
                title={`${t('Reset to default')} (${format ? format(defaultValue!) : `${defaultValue}${unit}`})`}
                aria-label={`${t('Reset to default')}: ${label}`}
                className="num flex items-center gap-1 rounded-sm border border-line px-1.5 py-px text-[9px] uppercase tracking-[0.12em] text-fg-3 transition-colors duration-100 hover:border-white/25 hover:text-fg"
              >
                <RotateCcw size={9} /> {t('Reset')}
              </motion.button>
            )}
          </AnimatePresence>
        </span>
        <label className="flex items-center gap-1 rounded border border-line bg-ob-2/70 px-2 py-0.5 focus-within:border-white/25">
          <input
            type="number"
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={(e) => onChange(clamp(parseFloat(e.target.value)))}
            className="num w-12 bg-transparent text-right text-xs text-fg outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
          />
          <span className="num text-[10px] text-fg-3">{unit}</span>
        </label>
      </div>
      <div className="flex items-center gap-2">
        <button className={stepBtn} onClick={() => onChange(clamp(value - step))} disabled={value <= min} aria-label={`Decrease ${label}`}>
          <Minus size={12} />
        </button>
        <div className="relative flex-1">
          {detents?.map((d) => (
            <span
              key={d}
              className={`pointer-events-none absolute top-1/2 h-2 w-px -translate-y-1/2 ${value === d ? 'bg-fg/70' : 'bg-white/20'}`}
              style={{ left: `calc(${((d - min) / (max - min)) * 100}% + ${6 - ((d - min) / (max - min)) * 12}px)` }}
            />
          ))}
          <AnimatePresence>
            {grab && (
              <motion.span
                initial={{ opacity: 0, y: 4, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.9, transition: { duration: 0.08 } }}
                transition={SPRING_MICRO}
                className="num pointer-events-none absolute -top-7 z-10 -translate-x-1/2 whitespace-nowrap rounded-sm border border-white/15 bg-ob-0 px-1.5 py-0.5 text-[10px] text-fg shadow-[0_4px_12px_rgba(0,0,0,0.5)]"
                style={{ left: `calc(${pct}% + ${6 - pct * 0.12}px)` }}
              >
                {shown}
              </motion.span>
            )}
          </AnimatePresence>
          <input
            type="range"
            className={`hud-range w-full ${grab ? 'grab' : ''}`}
            min={min}
            max={max}
            step={step}
            value={value}
            aria-label={label}
            style={{ '--p': `${pct}%` } as React.CSSProperties}
            onPointerDown={() => setGrab(true)}
            onPointerUp={() => setGrab(false)}
            onPointerCancel={() => setGrab(false)}
            onBlur={() => setGrab(false)}
            onChange={(e) => {
              const v = clamp(parseFloat(e.target.value))
              onChange(grab ? snap(v) : v)
            }}
          />
        </div>
        <button className={stepBtn} onClick={() => onChange(clamp(value + step))} disabled={value >= max} aria-label={`Increase ${label}`}>
          <Plus size={12} />
        </button>
      </div>
    </div>
  )
}
