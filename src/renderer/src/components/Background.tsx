import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { BG_PRESETS } from '../../../shared/appearance'
import { useApp } from '../state'

/** Full-window backdrop: preset / image / looping video + blur, brightness, opacity and HUD grid. */
export function Background() {
  const { appearance: a, performanceMode, windowActive } = useApp()
  const video = useRef<HTMLVideoElement>(null)
  const paused = performanceMode && !windowActive

  useEffect(() => {
    const v = video.current
    if (!v) return
    if (paused) v.pause()
    else v.play().catch(() => {})
  }, [paused, a.bgValue])

  const b = a.brightness / 100
  const filter = `blur(${a.blur}px) brightness(${b}) contrast(${100 + (a.brightness - 100) * 0.3}%)`
  const preset = a.bgKind === 'preset' ? BG_PRESETS.find((p) => p.id === a.bgValue) : undefined
  // Blur pulls transparent edges inward; scale up slightly to hide them.
  const scale = a.blur > 0 ? 1 + a.blur / 400 + 0.02 : 1

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <AnimatePresence>
        {a.bgKind !== 'none' && (
          <motion.div
            key={a.bgValue}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: a.opacity / 100 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            style={{ filter, transform: `scale(${scale})` }}
          >
            {preset && <div className="absolute inset-0" style={{ background: preset.css }} />}
            {a.bgKind === 'image' && <img src={a.bgValue} alt="" className="absolute inset-0 h-full w-full object-cover" />}
            {a.bgKind === 'video' && (
              <video ref={video} src={a.bgValue} autoPlay={!paused} loop muted playsInline className="absolute inset-0 h-full w-full object-cover" />
            )}
          </motion.div>
        )}
      </AnimatePresence>
      {/* Dark scrim keeps text readable on bright wallpapers. */}
      <div className="absolute inset-0 bg-gradient-to-br from-ob-0/40 via-transparent to-ob-0/70" />
      {a.grid && <div className="hud-grid absolute inset-0" style={{ ['--grid-a' as string]: (a.gridOpacity / 100) * 0.1 }} />}
    </div>
  )
}
