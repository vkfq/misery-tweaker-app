/** Shared motion tokens. Micro settles in ~80–120ms, macro in ~180–250ms; springs stay interruptible. */
export const SPRING_MICRO = { type: 'spring', stiffness: 700, damping: 40, mass: 0.6 } as const
export const SPRING_MACRO = { type: 'spring', stiffness: 420, damping: 38, mass: 0.9 } as const
export const SPRING_PILL = { type: 'spring', stiffness: 380, damping: 30 } as const
