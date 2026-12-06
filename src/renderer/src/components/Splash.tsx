import { motion } from 'framer-motion'

export function Splash() {
  return (
    <motion.div
      className="hud-grid fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-ob-0"
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-transparent via-white/[0.05] to-transparent [animation:scan_2.2s_linear_infinite]" />
      <motion.div
        className="flex flex-col items-center gap-6"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
      >
        <img src="./cross.png" alt="" className="h-28 w-28 object-contain drop-shadow-[0_0_24px_rgba(255,255,255,0.35)]" />
        <div className="relative">
          <img src="./logo.png" alt="MISERY" className="h-16 object-contain" />
          <div
            className="absolute inset-0 mix-blend-overlay [animation:shimmer_1.8s_ease-in-out_infinite]"
            style={{
              background: 'linear-gradient(110deg, transparent 40%, rgba(255,255,255,0.8) 50%, transparent 60%)',
              backgroundSize: '200% 100%',
              WebkitMaskImage: 'url(./logo.png)',
              WebkitMaskSize: 'contain',
              WebkitMaskRepeat: 'no-repeat',
              WebkitMaskPosition: 'center'
            }}
          />
        </div>
        <motion.div className="h-px w-48 origin-left bg-fg/50" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.6, ease: 'easeInOut' }} />
      </motion.div>
    </motion.div>
  )
}
