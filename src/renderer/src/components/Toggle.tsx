import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'

/** Spring toggle with a pulse ring on change. */
export function Toggle({ on, busy, onChange }: { on: boolean; busy?: boolean; onChange: (v: boolean) => void }) {
  const [pulse, setPulse] = useState(0)
  return (
    <button
      role="switch"
      aria-checked={on}
      disabled={busy}
      onClick={() => {
        setPulse((p) => p + 1)
        onChange(!on)
      }}
      className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-200 disabled:cursor-wait ${on ? 'border-fg/60 bg-fg/90' : 'border-line bg-ob-2'}`}
    >
      <motion.span
        className={`absolute top-[3px] h-4 w-4 rounded-full ${on ? 'bg-ob-0' : 'bg-fg-3'}`}
        animate={{ left: on ? 23 : 3 }}
        transition={{ type: 'spring', stiffness: 700, damping: 40, mass: 0.6 }}
      >
        {busy && <span className="absolute inset-0 animate-spin rounded-full border border-transparent border-t-fg-2" />}
      </motion.span>
      <AnimatePresence>
        {pulse > 0 && (
          <motion.span
            key={pulse}
            className="pointer-events-none absolute inset-0 rounded-full border border-fg/60"
            initial={{ opacity: 0.7, scale: 1 }}
            animate={{ opacity: 0, scale: 1.5 }}
            transition={{ duration: 0.5 }}
          />
        )}
      </AnimatePresence>
    </button>
  )
}

export function Badge({ on }: { on: boolean }) {
  return (
    <span className="relative inline-flex h-5 w-9 overflow-hidden rounded-sm border border-line text-[9px] font-semibold tracking-[0.18em]">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={on ? 'on' : 'off'}
          initial={{ y: on ? 12 : -12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: on ? -12 : 12, opacity: 0 }}
          className={`absolute inset-0 grid place-items-center ${on ? 'bg-fg text-ob-0' : 'text-fg-3'}`}
        >
          {on ? 'ON' : 'OFF'}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
