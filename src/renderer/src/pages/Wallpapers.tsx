import { motion } from 'framer-motion'
import { Check, RefreshCw, RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { HudCard } from '../components/HudCard'
import { useApp } from '../state'
import { t as tr, useT } from '../i18n'
import { SPRING_MICRO, SPRING_PILL } from '../motion'

interface Wp { id: string; name: string; url: string }

/** Bundled catalog applied as the Windows desktop wallpaper (Stretch). Restore puts the user's own back. */
export function Wallpapers() {
  const t = useT()
  const { log, toast } = useApp()
  const [list, setList] = useState<Wp[] | null>(null)
  const [canRestore, setCanRestore] = useState(false)
  const [sel, setSel] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    window.misery.wallpapers.list().then((r) => { setList(r.list); setCanRestore(r.canRestore) })
  }, [])

  const apply = async () => {
    const wp = list?.find((w) => w.id === sel)
    if (!wp || busy) return
    setBusy(true)
    const r = await window.misery.wallpapers.apply(wp.id)
    setBusy(false)
    if (!r.ok) return toast(`${tr('Failed')}: ${tr(r.error ?? 'unknown error')}`)
    setCanRestore(true)
    log('SYSTEM', `${tr('Desktop wallpaper applied')}: "${wp.name}"`)
    toast(`${tr('Desktop wallpaper applied')}: "${wp.name}"`)
  }

  const restore = async () => {
    setBusy(true)
    const r = await window.misery.wallpapers.restore()
    setBusy(false)
    if (!r.ok) return toast(tr(r.error ?? 'unknown error'))
    setCanRestore(false)
    setSel(null)
    log('SYSTEM', tr('Original desktop wallpaper restored'))
    toast(tr('Original desktop wallpaper restored'))
  }

  const ready = sel !== null && !busy
  return (
    <div className="space-y-5">
      <HudCard
        title={t('Wallpapers')}
        right={
          <div className="flex items-center gap-2">
            <button
              onClick={restore}
              disabled={!canRestore || busy}
              className="flex items-center gap-1.5 rounded border border-line bg-ob-2/70 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-2 transition-colors duration-100 hover:border-white/20 hover:text-fg disabled:pointer-events-none disabled:opacity-40"
            >
              <RotateCcw size={12} /> {t('Restore')}
            </button>
            <motion.button
              onClick={apply}
              disabled={!ready}
              animate={{ opacity: ready ? 1 : 0.35, scale: ready ? 1 : 0.97 }}
              whileTap={ready ? { scale: 0.95 } : undefined}
              transition={SPRING_MICRO}
              className={`flex items-center gap-1.5 rounded border px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] transition-colors duration-100 ${ready ? 'border-fg bg-fg text-ob-0 shadow-[0_0_14px_rgba(255,255,255,0.18)] hover:bg-white' : 'pointer-events-none border-line bg-ob-2 text-fg-3'}`}
            >
              {busy ? <RefreshCw size={12} className="animate-spin" /> : <Check size={12} />} {t('Apply')}
            </motion.button>
          </div>
        }
      >
        <p className="text-xs text-fg-3">{t('Pick a wallpaper, then Apply to set it as your Windows desktop (Stretch). Restore brings back your original wallpaper and fit mode.')}</p>
      </HudCard>

      {list === null ? (
        <div className="grid grid-cols-3 gap-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="aspect-video animate-pulse rounded border border-line bg-white/[0.03]" />)}</div>
      ) : list.length === 0 ? (
        <HudCard><p className="text-xs text-fg-3">{t('No wallpapers found in assets/wallpapers.')}</p></HudCard>
      ) : (
        <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.02 } } }} className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {list.map((w) => {
            const active = sel === w.id
            return (
              <motion.button
                key={w.id}
                variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: SPRING_MICRO } }}
                onClick={() => setSel(active ? null : w.id)}
                className="group/w text-left"
              >
                <div className={`relative aspect-video overflow-hidden rounded border transition-colors duration-100 ${active ? 'border-transparent' : 'border-line group-hover/w:border-white/25'}`}>
                  <img src={w.url} alt="" loading="lazy" decoding="async" draggable={false} className="h-full w-full object-cover transition-transform duration-200 ease-out will-change-transform group-hover/w:scale-[1.04]" />
                  <span className="pointer-events-none absolute left-0 top-0 h-2 w-2 border-l border-t border-fg/60" />
                  <span className="pointer-events-none absolute bottom-0 right-0 h-2 w-2 border-b border-r border-fg/60" />
                  {active && (
                    <motion.span layoutId="wp-ring" transition={SPRING_PILL} className="pointer-events-none absolute inset-0 rounded border-2 border-fg shadow-[inset_0_0_18px_rgba(255,255,255,0.18)]">
                      <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-fg text-ob-0"><Check size={11} strokeWidth={3} /></span>
                    </motion.span>
                  )}
                </div>
                <div className={`num mt-1.5 truncate text-[10px] uppercase tracking-[0.14em] ${active ? 'text-fg' : 'text-fg-3'}`}>{w.name}</div>
              </motion.button>
            )
          })}
        </motion.div>
      )}
    </div>
  )
}
