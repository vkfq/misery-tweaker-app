import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { CrosshairState } from '../../shared/crosshair'

function Overlay() {
  const [s, setS] = useState<CrosshairState | null>(null)
  const [nat, setNat] = useState({ w: 0, h: 0 })
  useEffect(() => window.misery.crosshair.onState(setS), [])
  if (!s?.src) return null
  // Sizes are in physical pixels: undo Windows display scaling so 100% = native image pixels.
  const dpr = window.devicePixelRatio || 1
  const pw = Math.max(1, Math.round((nat.w * s.width) / 100))
  const ph = Math.max(1, Math.round((nat.h * s.height) / 100))
  // Snap the top-left corner to a whole physical pixel so thin lines stay sharp.
  const left = Math.round((window.innerWidth * dpr) / 2 + s.x - pw / 2) / dpr
  const top = Math.round((window.innerHeight * dpr) / 2 + s.y - ph / 2) / dpr
  return (
    <img
      src={s.src}
      draggable={false}
      onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
      style={{
        position: 'absolute',
        left,
        top,
        width: nat.w ? pw / dpr : undefined,
        height: nat.h ? ph / dpr : undefined,
        visibility: nat.w ? 'visible' : 'hidden',
        opacity: s.opacity / 100,
        imageRendering: s.width > 100 || s.height > 100 ? 'pixelated' : 'auto',
        pointerEvents: 'none'
      }}
    />
  )
}

createRoot(document.getElementById('root')!).render(<Overlay />)
