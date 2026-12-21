import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import { Background } from './components/Background'
import { LiveField } from './gl/LiveField'
import { Cursor } from './components/Fx'
import { useEffect, useRef, useState } from 'react'
import Lenis from 'lenis'
import { lenisRef } from './lenisRef'
import { Palette, PAGE_ORDER } from './components/Palette'
import { t as tr } from './i18n'
import { Sidebar, Titlebar, Toasts } from './components/Chrome'
import { Splash } from './components/Splash'
import { Home } from './pages/Home'
import { Aggressive } from './pages/Aggressive'
import { User } from './pages/User'
import { Tweaks } from './pages/Tweaks'
import { Crosshair } from './pages/Crosshair'
import { Display } from './pages/Display'
import { Settings } from './pages/Settings'
import { Cleanup } from './pages/Cleanup'
import { Wallpapers } from './pages/Wallpapers'
import { useApp, type Page } from './state'
import { SPRING_MACRO } from './motion'

const pages: Record<Page, () => React.JSX.Element | null> = {
  home: Home,
  aggressive: Aggressive,
  cleanup: Cleanup,
  user: User,
  tweaks: Tweaks,
  crosshair: Crosshair,
  display: Display,
  wallpapers: Wallpapers,
  settings: Settings
}

let startLogged = false // StrictMode runs effects twice in dev

export function App() {
  const { page, dir, reduceMotion, performanceMode, windowActive, set } = useApp()
  const paused = performanceMode && !windowActive
  const [splash, setSplash] = useState(true)

  useEffect(() => {
    const t = setTimeout(() => setSplash(false), 3000)
    window.misery.config.get().then((c) =>
      set({ crosshairActive: c.crosshairActive, appearance: c.appearance, reduceMotion: c.reduceMotion, performanceMode: c.performanceMode, lang: c.language ?? 'pt-BR' })
    )
    window.misery.tweaks.status().then((s) => set({ activeTweaks: Object.keys(s).filter((k) => s[k]) }))
    const off = window.misery.crosshair.onActive((v) => set({ crosshairActive: v }))
    const offActive = window.misery.onActive((v) => set({ windowActive: v }))
    window.misery.history.get().then((h) => {
      // Merge: entries logged before the saved list arrived must not be dropped.
      const cur = useApp.getState().history
      const ids = new Set(h.map((e) => e.id))
      set({ history: [...cur.filter((e) => !ids.has(e.id)), ...h].sort((a, b) => b.t - a.t) })
    })
    if (!startLogged) { startLogged = true; useApp.getState().log('SYSTEM', 'MISERY started') }
    return () => { clearTimeout(t); off(); offActive() }
  }, [set])

  // Keep Discord Rich Presence in sync with the active tweak count.
  const tweakCount = useApp((s) => s.activeTweaks.length)
  useEffect(() => window.misery.discord.activity(tweakCount), [tweakCount])

  // Keyboard: Ctrl+K palette, Ctrl+1..9 pages, Esc closes the palette.
  const [palette, setPalette] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((v) => !v) }
      else if (e.ctrlKey && !e.shiftKey && !e.altKey && /^[1-9]$/.test(e.key)) { e.preventDefault(); setPalette(false); useApp.getState().go(PAGE_ORDER[+e.key - 1]) }
      else if (e.key === 'Escape') setPalette(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Game profile switches are logged here so they show in History from any page.
  useEffect(() => window.misery.profiles.onActive((id) => {
    window.misery.profiles.get().then((r) => {
      const name = r.list.find((x) => x.id === id)?.name
      useApp.getState().log('SYSTEM', name ? `${tr('Profile applied')}: "${name}"` : tr('Profile ended, setup restored'))
    })
  }), [])

  // Interpolated wheel scrolling; off with Reduce Motion or while FX are paused.
  const scroller = useRef<HTMLElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const lenisOff = reduceMotion || paused
  useEffect(() => {
    if (lenisOff || !scroller.current || !content.current) return
    const lenis = new Lenis({ wrapper: scroller.current, content: content.current, lerp: 0.18, wheelMultiplier: 0.9, smoothWheel: true })
    lenisRef.current = lenis
    let id = requestAnimationFrame(function loop(t) { lenis.raf(t); id = requestAnimationFrame(loop) })
    return () => { cancelAnimationFrame(id); lenisRef.current = null; lenis.destroy() }
  }, [lenisOff])
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }) }, [page])

  const Current = pages[page]
  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'never'}>
    <div className={`relative flex h-full flex-col ${reduceMotion || paused ? 'reduce-motion' : ''}`}>
      <Background />
      {!reduceMotion && <LiveField paused={paused} />}
      <Cursor />
      <AnimatePresence>{splash && <Splash key="splash" />}</AnimatePresence>
      <Titlebar />
      <div className="relative flex min-h-0 flex-1">
        <Sidebar />
        <main ref={scroller} className="relative min-w-0 flex-1 overflow-y-auto">
          <img src="./logo.png" alt="" className="pointer-events-none absolute right-6 top-5 h-5 opacity-20" />
          <div ref={content} className="mx-auto max-w-5xl px-8 pb-10 pt-14">
            <AnimatePresence mode="wait" custom={dir}>
              <motion.div
                key={page}
                custom={dir}
                initial={{ opacity: 0, x: dir * 20 }}
                animate={{ opacity: 1, x: 0, transition: SPRING_MACRO }}
                exit={{ opacity: 0, x: dir * -12, transition: { duration: 0.12, ease: 'easeIn' } }}
                style={{ willChange: 'transform, opacity' }}
              >
                <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.02 } } }}>
                  <Current />
                </motion.div>
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
      <Toasts />
      <Palette open={palette} onClose={() => setPalette(false)} />
    </div>
    </MotionConfig>
  )
}
