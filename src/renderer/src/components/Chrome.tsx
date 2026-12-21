import { AnimatePresence, motion } from 'framer-motion'
import { Copy, Eraser, Flame, Crosshair, Home, Minus, Monitor, Settings, Square, SlidersHorizontal, User, X, Image as ImageIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SPRING_MACRO } from '../motion'
import { useApp, type Page } from '../state'
import { useT } from '../i18n'

export const DISCORD_INVITE = 'https://discord.gg/duf7Cpubtb'

export function Titlebar() {
  const t = useT()
  const [max, setMax] = useState(false)
  useEffect(() => window.misery.win.onMaximized(setMax), [])
  const btn = 'no-drag grid h-9 w-11 place-items-center text-fg-2 transition-colors hover:bg-white/5 hover:text-fg'
  return (
    <div className="drag relative z-20 flex h-9 shrink-0 items-center justify-between border-b border-line bg-ob-0/80 backdrop-blur">
      <div className="flex items-center gap-2 pl-3">
        <img src="./cross.png" className="h-5 w-5 object-contain" alt="" />
        <img src="./logo.png" className="h-4 object-contain opacity-90" alt="MISERY" />
      </div>
      <div className="flex">
        <button className={btn} onClick={() => window.misery.win.minimize()} aria-label={t('Minimize')}><Minus size={14} /></button>
        <button className={btn} onClick={() => window.misery.win.maximize()} aria-label={t('Maximize')}>
          {max ? <Copy size={12} /> : <Square size={12} />}
        </button>
        <button className={`${btn} hover:bg-red-600/80`} onClick={() => window.misery.win.close()} aria-label={t('Close')}><X size={14} /></button>
      </div>
    </div>
  )
}

const nav: { id: Page; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'aggressive', label: 'Aggressive', icon: Flame },
  { id: 'cleanup', label: 'Cleanup', icon: Eraser },
  { id: 'user', label: 'User', icon: User },
  { id: 'tweaks', label: 'Tweaks', icon: SlidersHorizontal },
  { id: 'crosshair', label: 'Crosshair', icon: Crosshair },
  { id: 'display', label: 'Display', icon: Monitor },
  { id: 'wallpapers', label: 'Wallpapers', icon: ImageIcon },
  { id: 'settings', label: 'Settings', icon: Settings }
]

export function Sidebar() {
  const { page, go } = useApp()
  const t = useT()
  return (
    <aside className="relative z-10 flex w-56 shrink-0 flex-col border-r border-line bg-ob-0/60 backdrop-blur-md">
      <nav className="flex flex-col gap-1 p-3 pt-5">
        {nav.map(({ id, label, icon: Icon }) => {
          const active = page === id
          return (
            <button
              key={id}
              onClick={() => go(id)}
              className={`relative flex h-10 items-center gap-3 rounded px-3 text-[13px] font-medium tracking-wide transition-colors ${active ? 'text-fg' : 'text-fg-3 hover:text-fg-2'}`}
            >
              {active && (
                <motion.span
                  layoutId="nav-active"
                  className="absolute inset-0 rounded border border-line bg-white/[0.04]"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                >
                  <span className="absolute -left-3 top-2 bottom-2 w-[2px] rounded bg-fg shadow-[0_0_12px_2px_rgba(255,255,255,0.45)]" />
                </motion.span>
              )}
              <Icon size={16} className="relative" />
              <span className="relative uppercase">{t(label)}</span>
            </button>
          )
        })}
      </nav>
      <div className="mt-auto border-t border-line p-4">
        <a
          href={DISCORD_INVITE}
          target="_blank"
          rel="noreferrer"
          className="mb-4 flex items-center gap-2.5 rounded border border-[#5865F2]/40 bg-[#5865F2]/10 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#aab1ff] transition-colors hover:border-[#5865F2] hover:bg-[#5865F2]/25 hover:text-white"
        >
          <DiscordIcon /> {t('Join Discord')}
        </a>
        <div className="space-y-1 text-[10px] text-fg-3">
          <div className="num">MISERY v1.0.0</div>
          <div>© 2026 MISERY</div>
        </div>
      </div>
    </aside>
  )
}

export function Toasts() {
  const { toasts, dismiss } = useApp()
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-72 flex-col gap-2">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 40 }}
            transition={SPRING_MACRO}
            onClick={() => !t.action && dismiss(t.id)}
            className="pointer-events-auto relative flex items-center gap-3 overflow-hidden rounded border border-line bg-ob-2/95 px-4 py-3 text-[13px] backdrop-blur"
          >
            <span className="flex-1">{t.msg}</span>
            {t.action && (
              <motion.button
                whileTap={{ scale: 0.94 }}
                onClick={t.action.fn}
                className="shrink-0 rounded border border-fg/60 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-fg transition-colors duration-100 hover:bg-fg hover:text-ob-0"
              >
                {t.action.label}
              </motion.button>
            )}
            <motion.div
              className="absolute bottom-0 left-0 h-px w-full origin-left bg-fg/60"
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: t.ms / 1000, ease: 'linear' }}
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

export function DiscordIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.5 9.2-.3 13.8.1 18.3a19.9 19.9 0 0 0 6 3l1.3-2a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2a19.8 19.8 0 0 0 6-3c.5-5.2-.9-9.8-3.6-13.9ZM8 15.5c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.7 8 10.7s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z" />
    </svg>
  )
}
