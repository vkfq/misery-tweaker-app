import type Lenis from 'lenis'

/** The page scroller's Lenis instance (null when Reduce Motion / paused FX turn it off). */
export const lenisRef: { current: Lenis | null } = { current: null }
