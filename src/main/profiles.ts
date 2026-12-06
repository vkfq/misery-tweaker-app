import type { CrosshairState } from '../shared/crosshair'
import type { DisplayLook } from '../shared/display'
import type { GameProfile } from '../shared/profiles'
import { processNames } from '../native-tweaks/display'

interface Hooks {
  list: () => GameProfile[]
  enabled: () => boolean
  current: () => { crosshair: CrosshairState; crosshairOn: boolean; look: DisplayLook }
  apply: (p: { crosshair: CrosshairState; crosshairOn: boolean; look: DisplayLook }) => void
  notify: (activeId: string | null) => void
}

let timer: NodeJS.Timeout | undefined
let active: string | null = null
let snapshot: ReturnType<Hooks['current']> | null = null
let busy = false

/** Polls the process list (via the display helper, no extra spawns) and swaps profiles on game launch/exit. */
export function startProfileWatcher(h: Hooks): void {
  const tick = async () => {
    if (busy) return
    busy = true
    try {
      const profiles = h.list().filter((p) => p.exe.trim())
      let match: GameProfile | undefined
      if (h.enabled() && profiles.length) {
        const r = await processNames()
        const running = new Set(r.ok ? r.names : [])
        match = profiles.find((p) => running.has(p.exe.trim().toLowerCase()))
      }
      const id = match?.id ?? null
      if (id === active) return
      if (match) {
        if (!active) snapshot = h.current() // remember the desktop setup once
        h.apply(match)
      } else if (snapshot) {
        h.apply(snapshot)
        snapshot = null
      }
      active = id
      h.notify(active)
    } finally {
      busy = false
    }
  }
  clearInterval(timer)
  timer = setInterval(tick, 3000)
  tick()
}

export const activeProfile = () => active
export const stopProfileWatcher = () => clearInterval(timer)
