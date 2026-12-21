import { AnimatePresence, motion } from 'framer-motion'
import { Command, Crosshair, Gamepad2, Monitor, Search, SlidersHorizontal, CornerDownLeft } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { TweakMeta } from '../../../native-tweaks/catalog'
import { PRESETS } from '../../../shared/display'
import type { GameProfile } from '../../../shared/profiles'
import { LIBRARY } from '../crosshairs'
import { useApp, type Page } from '../state'
import { t as tr, TWEAK_PT, useT } from '../i18n'
import { SPRING_MACRO, SPRING_PILL } from '../motion'

export const PAGE_ORDER: Page[] = ['home', 'aggressive', 'cleanup', 'user', 'tweaks', 'crosshair', 'display', 'wallpapers', 'settings']
const PAGE_LABEL: Record<Page, string> = { home: 'Home', aggressive: 'Aggressive', cleanup: 'Cleanup', user: 'User', tweaks: 'Tweaks', crosshair: 'Crosshair', display: 'Display', wallpapers: 'Wallpapers', settings: 'Settings' }

interface Item { id: string; group: string; label: string; hint?: string; icon: typeof Search; run: () => void | Promise<void> }

/** Subsequence fuzzy match; higher is better, -1 = no match. Rewards consecutive hits and word starts. */
function score(q: string, text: string): number {
  if (!q) return 0
  const s = text.toLowerCase()
  let i = 0, total = 0, streak = 0
  for (let j = 0; j < s.length && i < q.length; j++) {
    if (s[j] === q[i]) {
      streak++
      total += 1 + streak * 2 + (j === 0 || s[j - 1] === ' ' ? 4 : 0)
      i++
    } else streak = 0
  }
  return i === q.length ? total - s.length * 0.05 : -1
}

/** Ctrl+K palette: jump to pages, toggle tweaks, switch crosshair presets, apply looks and profiles. */
export function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT()
  const { go, log, toast, lang } = useApp()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const [tweaks, setTweaks] = useState<TweakMeta[]>([])
  const [status, setStatus] = useState<Record<string, boolean>>({})
  const [profiles, setProfiles] = useState<GameProfile[]>([])
  const listRef = useRef<HTMLDivElement>(null)

  // Pre-warm data once so opening never waits on IPC.
  useEffect(() => { window.misery.tweaks.list().then(setTweaks) }, [])
  useEffect(() => {
    if (!open) return
    setQ('')
    setSel(0)
    window.misery.tweaks.status().then(setStatus)
    window.misery.profiles.get().then((r) => setProfiles(r.list))
  }, [open])

  const items = useMemo<Item[]>(() => {
    const out: Item[] = PAGE_ORDER.map((p, i) => ({ id: `page:${p}`, group: tr('Pages'), label: tr(PAGE_LABEL[p]), hint: `Ctrl+${i + 1}`, icon: Command, run: () => go(p) }))
    for (const m of tweaks) {
      const title = lang === 'pt-BR' && TWEAK_PT[m.id] ? TWEAK_PT[m.id].title : m.title
      const on = !!status[m.id]
      out.push({
        id: `tweak:${m.id}`, group: tr('Tweaks'), label: title, hint: on ? 'ON' : 'OFF', icon: SlidersHorizontal,
        run: async () => {
          const r = await window.misery.tweaks.set([m.id], !on)
          const ok = r[m.id]?.ok
          if (ok) log('TWEAKS', `${title} ${tr(!on ? 'enabled' : 'restored')}`)
          toast(ok ? `${title} ${tr(!on ? 'on' : 'off')}` : tr(r[m.id]?.error ?? 'unknown error'))
          const s = await window.misery.tweaks.status()
          useApp.getState().set({ activeTweaks: Object.keys(s).filter((k) => s[k]) })
        }
      })
    }
    for (const c of LIBRARY) {
      out.push({
        id: `xh:${c.name}`, group: tr('Crosshair'), label: c.name, icon: Crosshair,
        run: async () => {
          const { state } = await window.misery.crosshair.get()
          const next = { ...state, src: c.src, name: c.name }
          window.misery.crosshair.update(next)
          window.dispatchEvent(new CustomEvent('misery:crosshair', { detail: next }))
          log('CROSSHAIR', `${tr('Preset loaded')}: "${c.name}"`)
          toast(`${tr('Preset loaded')}: "${c.name}"`)
        }
      })
    }
    for (const p of PRESETS) {
      out.push({
        id: `look:${p.name}`, group: tr('Display'), label: tr(p.name), hint: tr(p.desc), icon: Monitor,
        run: async () => {
          await window.misery.display.apply(p.look)
          window.dispatchEvent(new CustomEvent('misery:look', { detail: p.look }))
          log('DISPLAY', `${tr('Look applied')}: "${tr(p.name)}"`)
          toast(`${tr('Look applied')}: "${tr(p.name)}"`)
        }
      })
    }
    for (const p of profiles) {
      out.push({ id: `profile:${p.id}`, group: tr('Game Profiles'), label: p.name, hint: p.exe, icon: Gamepad2, run: () => window.misery.profiles.apply(p) })
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tweaks, status, profiles, lang])

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return items
    return items
      .map((it) => ({ it, s: Math.max(score(needle, it.label), score(needle, `${it.group} ${it.label}`) - 2) }))
      .filter((r) => r.s >= 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 40)
      .map((r) => r.it)
  }, [q, items])

  useEffect(() => setSel(0), [q])
  useEffect(() => {
    listRef.current?.querySelector(`[data-i="${sel}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [sel])

  const exec = (it: Item | undefined) => {
    if (!it) return
    onClose()
    it.run()
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-start justify-center bg-black/50 pt-[14vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
          transition={{ duration: 0.12 }}
          onMouseDown={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1 } }}
            transition={SPRING_MACRO}
            onMouseDown={(e) => e.stopPropagation()}
            className="relative w-[560px] overflow-hidden rounded-md border border-white/12 bg-ob-1/95 shadow-[0_24px_64px_rgba(0,0,0,0.6)] backdrop-blur-md"
          >
            <span className="pointer-events-none absolute left-0 top-0 h-2.5 w-2.5 border-l border-t border-fg/70" />
            <span className="pointer-events-none absolute bottom-0 right-0 h-2.5 w-2.5 border-b border-r border-fg/70" />
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <Search size={15} className="text-fg-3" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(results.length - 1, s + 1)) }
                  else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)) }
                  else if (e.key === 'Enter') { e.preventDefault(); exec(results[sel]) }
                }}
                placeholder={t('Search pages, tweaks, crosshairs, looks…')}
                className="flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-3"
              />
              <kbd className="num rounded border border-line px-1.5 py-0.5 text-[10px] text-fg-3">ESC</kbd>
            </div>
            <div ref={listRef} data-lenis-prevent className="max-h-[52vh] overflow-y-auto p-1.5">
              {results.length === 0 && <p className="py-8 text-center text-xs text-fg-3">{t('No results')}</p>}
              {results.map((it, i) => {
                const Icon = it.icon
                const showGroup = i === 0 || results[i - 1].group !== it.group
                return (
                  <div key={it.id}>
                    {showGroup && <div className="label px-3 pb-1 pt-2.5 text-[9px] text-fg-3">{it.group}</div>}
                    <button
                      data-i={i}
                      onMouseMove={() => sel !== i && setSel(i)}
                      onClick={() => exec(it)}
                      className={`relative flex w-full items-center gap-3 rounded px-3 py-2 text-left text-[13px] ${sel === i ? 'text-fg' : 'text-fg-2'}`}
                    >
                      {sel === i && <motion.span layoutId="palette-sel" transition={SPRING_PILL} className="absolute inset-0 rounded border border-white/10 bg-white/[0.06]" />}
                      <Icon size={13} className="relative shrink-0 text-fg-3" />
                      <span className="relative flex-1 truncate">{it.label}</span>
                      {it.hint && <span className={`num relative max-w-[45%] truncate text-[10px] ${it.hint === 'ON' ? 'text-emerald-400' : 'text-fg-3'}`}>{it.hint}</span>}
                      {sel === i && <CornerDownLeft size={11} className="relative text-fg-3" />}
                    </button>
                  </div>
                )
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
