import { AnimatePresence, motion } from 'framer-motion'
import { RotateCcw, ShieldAlert, Zap, Layers } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { TweakId, TweakMeta, TweakResult, TweakTab } from '../../../native-tweaks/catalog'
import { HudCard } from '../components/HudCard'
import { Counter } from '../components/Counter'
import { Badge, Toggle } from '../components/Toggle'
import { useApp } from '../state'
import { t as tr, TWEAK_PT, useT } from '../i18n'
import { SPRING_MICRO, SPRING_PILL } from '../motion'
import { PollingTester, SysReadout } from '../components/Readouts'

const TABS: TweakTab[] = ['MOUSE', 'KEYBOARD', 'PERFORMANCE']

export function Tweaks() {
  const { set, log, toast, lang } = useApp()
  const t = useT()
  const tw = (m: TweakMeta) => (lang === 'pt-BR' && TWEAK_PT[m.id] ? TWEAK_PT[m.id] : { title: m.title, desc: m.desc })
  const [list, setList] = useState<TweakMeta[]>([])
  const [status, setStatus] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState<Set<string>>(new Set())
  const [tab, setTab] = useState<TweakTab>('MOUSE')
  const [loading, setLoading] = useState(true)

  const sync = useCallback((s: Record<string, boolean>) => {
    setStatus(s)
    set({ activeTweaks: Object.keys(s).filter((k) => s[k]) })
  }, [set])

  /** Preset results land as a ~20ms wave across the cards instead of all at once. */
  const syncWave = (s: Record<string, boolean>, order: string[]) => {
    const changed = order.filter((id) => !!s[id] !== !!status[id])
    if (useApp.getState().reduceMotion || changed.length < 2) return sync(s)
    changed.forEach((id, i) => setTimeout(() => setStatus((cur) => ({ ...cur, [id]: !!s[id] })), i * 20))
    setTimeout(() => sync(s), changed.length * 20)
  }

  useEffect(() => {
    window.misery.tweaks.list().then(setList)
    window.misery.tweaks.status().then(sync).finally(() => setLoading(false))
  }, [sync])

  const title = (id: string) => {
    const m = list.find((x) => x.id === id)
    return m ? tw(m).title : id
  }

  const report = (res: Record<string, TweakResult>, on: boolean) => {
    const failed = Object.entries(res).filter(([, r]) => !r.ok)
    const okCount = Object.keys(res).length - failed.length
    for (const [id, r] of Object.entries(res)) if (r.ok) log('TWEAKS', `${title(id)} ${tr(on ? 'enabled' : 'restored')}`)
    if (failed.length) toast(`${failed.length} ${tr('failed')}: ${tr(failed[0][1].error ?? 'unknown error')}`)
    else if (okCount > 1) toast(on ? `${okCount} ${tr('tweaks applied')}` : tr('Tweaks restored'))
    else if (okCount === 1) toast(`${title(Object.keys(res)[0])} ${tr(on ? 'on' : 'off')}`)
    else toast(tr('Nothing to restore'))
  }

  const run = async (ids: TweakId[], on: boolean) => {
    if (!ids.length) return
    setBusy((b) => new Set([...b, ...ids]))
    try {
      report(await window.misery.tweaks.set(ids, on), on)
    } finally {
      syncWave(await window.misery.tweaks.status(), shownOrder())
      setBusy((b) => new Set([...b].filter((x) => !ids.includes(x as TweakId))))
    }
  }

  const preset = (kind: 'essential' | 'complete') => {
    const ids = list.filter((t) => (kind === 'complete' || t.essential) && !status[t.id]).map((t) => t.id)
    if (!ids.length) return toast(t('Already applied'))
    run(ids, true)
  }

  const restore = async () => {
    const ids = list.map((t) => t.id)
    setBusy(new Set(ids))
    try {
      report(await window.misery.tweaks.restoreAll(), false)
    } finally {
      syncWave(await window.misery.tweaks.status(), shownOrder())
      setBusy(new Set())
    }
  }

  const shown = useMemo(() => list.filter((t) => t.tab === tab), [list, tab])
  const shownOrder = () => [...shown.map((m) => m.id), ...list.filter((m) => m.tab !== tab).map((m) => m.id)]
  const diff = {
    essential: { on: list.filter((m) => m.essential && !status[m.id]).length, off: 0 },
    complete: { on: list.filter((m) => !status[m.id]).length, off: 0 },
    restore: { on: 0, off: list.filter((m) => status[m.id]).length }
  }
  const activeInTab = shown.filter((t) => status[t.id]).length
  const anyBusy = busy.size > 0

  return (
    <div className="space-y-5">
      <HudCard
        title={t('Tweaks')}
        right={
          <div className="flex gap-2">
            <PresetBtn icon={Zap} label={t('Essential')} diff={diff.essential} onClick={() => preset('essential')} disabled={anyBusy || loading} />
            <PresetBtn icon={Layers} label={t('Complete')} diff={diff.complete} onClick={() => preset('complete')} disabled={anyBusy || loading} />
            <PresetBtn icon={RotateCcw} label={t('Restore')} diff={diff.restore} onClick={restore} disabled={anyBusy || loading} />
          </div>
        }
      >
        <div className="flex items-center justify-between">
          <div className="flex gap-1">
            {TABS.map((tb) => (
              <button
                key={tb}
                onClick={() => setTab(tb)}
                className={`relative px-4 py-2 text-[11px] font-semibold tracking-[0.2em] transition-colors ${tab === tb ? 'text-fg' : 'text-fg-3 hover:text-fg-2'}`}
              >
                {t(tb)}
                {tab === tb && (
                  <motion.span layoutId="tweak-tab" className="absolute inset-x-2 -bottom-px h-px bg-fg shadow-[0_0_8px_rgba(255,255,255,0.6)]" transition={SPRING_PILL} />
                )}
              </button>
            ))}
          </div>
          <div className="num text-[11px] text-fg-3">
            {shown.length} {t('MODULES')} · <Counter value={activeInTab} className="text-fg" /> {t('ACTIVE')}
          </div>
        </div>
        <p className="mt-3 text-xs text-fg-3">{t('Every change is backed up first. Restore puts Windows back exactly as it was.')}</p>
      </HudCard>

      {tab === 'MOUSE' && <PollingTester />}
      {tab === 'PERFORMANCE' && <SysReadout />}

      <motion.div key={tab} initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.02 } } }} className="grid grid-cols-2 gap-4">
        {shown.map((m) => (
          <HudCard key={m.id} className={`flex flex-col ${busy.has(m.id) ? 'pending-shimmer' : ''}`}>
            <div className="flex items-start justify-between gap-4">
              <h4 className="font-display text-[13px] font-semibold uppercase tracking-[0.12em]">{tw(m).title}</h4>
              <Badge on={!!status[m.id]} />
            </div>
            <p className="mt-2 flex-1 text-xs leading-relaxed text-fg-2">{tw(m).desc}</p>
            <div className="mt-4 flex items-center justify-between">
              <div className="flex gap-1.5">
                {m.admin && <Chip icon><ShieldAlert size={10} /> {t('Admin')}</Chip>}
                {m.note && <Chip>{t(m.note)}</Chip>}
              </div>
              <Toggle on={!!status[m.id]} busy={busy.has(m.id) || loading} onChange={(v) => run([m.id], v)} />
            </div>
          </HudCard>
        ))}
      </motion.div>
    </div>
  )
}

function PresetBtn({ icon: Icon, label, diff, ...rest }: { icon: typeof Zap; label: string; diff: { on: number; off: number }; onClick: () => void; disabled?: boolean }) {
  const t = useT()
  const [hover, setHover] = useState(false)
  return (
    <div className="relative" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <motion.button
        whileTap={{ scale: 0.96 }}
        transition={SPRING_MICRO}
        className="flex items-center gap-1.5 rounded border border-line bg-ob-2/70 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-2 transition-colors duration-100 hover:border-white/20 hover:text-fg disabled:opacity-40"
        {...rest}
      >
        <Icon size={12} /> {label}
      </motion.button>
      <AnimatePresence>
        {hover && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96, transition: { duration: 0.08 } }}
            transition={SPRING_MICRO}
            className="num pointer-events-none absolute right-0 top-full z-20 mt-1.5 flex gap-2 whitespace-nowrap rounded border border-white/15 bg-ob-0/95 px-2 py-1 text-[10px]"
          >
            {diff.on === 0 && diff.off === 0 ? (
              <span className="text-fg-3">{t('No changes')}</span>
            ) : (
              <>
                {diff.on > 0 && <span className="text-emerald-400">+{diff.on} ON</span>}
                {diff.off > 0 && <span className="text-fg-2">−{diff.off} OFF</span>}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Chip({ children, icon }: { children: React.ReactNode; icon?: boolean }) {
  return (
    <span className={`flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] ${icon ? 'border-amber-500/30 text-amber-400/90' : 'border-line text-fg-3'}`}>
      {children}
    </span>
  )
}
