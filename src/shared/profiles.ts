import type { CrosshairState } from './crosshair'
import type { DisplayLook } from './display'

/** A Crosshair + Display Look bundle, optionally auto-applied while `exe` is running. */
export interface GameProfile {
  id: string
  name: string
  exe: string // e.g. "cs2.exe"; empty = manual only
  crosshair: CrosshairState
  crosshairOn: boolean
  look: DisplayLook
}
