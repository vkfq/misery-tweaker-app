import { AnimatePresence, motion } from 'framer-motion'
import { Check, Lock, RefreshCw, ScanSearch, Trash2, TriangleAlert, X } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { CLEAN_CATEGORIES, type CleanEvent, type CleanItem } from '../../../shared/clean'
import { blip } from '../components/Fx'
import { HudCard } from '../components/HudCard'
import { t as tr, useT } from '../i18n'
import { SPRING_MICRO } from '../motion'
import { useApp } from '../state'

type App = Extract<CleanItem, { group: 'app' }>
type FileItem = Extract<CleanItem, { group: 'file' }>
type StepState = Extract<CleanEvent, { type: 'step' }>

const size = (b: number | null | undefined) =>
  b == null ? '—' : b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(1)} GB` : `${Math.round(b / 1024 ** 2)} MB`
const bySize = (a: { bytes: number | null }, b: { bytes: number | null }) => (b.bytes ?? 0) - (a.bytes ?? 0)
const btn = 'flex items-center gap-1.5 rounded border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors duration-100 disabled:pointer-events-none disabled:opacity-40'
const ghost = `${btn} border-line bg-ob-2/70 text-fg-2 hover:border-white/20 hover:text-fg`
const danger = `${btn} border-[#ff2a3d]/60 bg-[#ff2a3d]/15 text-fg hover:bg-[#ff2a3d]/30`

/** Extreme cleanup of C:. Nothing is deleted before a scan, a selection and a confirmation. */
export function Cleanup() {
  const t = useT()
  const { log, toast } = useApp()
  const [busy, setBusy] = useState<'scan' | 'clean' | null>(null)
  const [scanned, setScanned] = useState(false)
  const [cats, setCats] = useState<Record<string, number | null>>({})
  const [apps, setApps] = useState<App[]>([])
  const [files, setFiles] = useState<FileItem[]>([])
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [steps, setSteps] = useState<Record<string, StepState>>({})
  const [space, setSpace] = useState<{ free: number; total: number } | null>(null)
  const [confirm, setConfirm] = useState(false)

  useEffect(() => window.misery.clean.onEvent((e) => {
    if (e.type === 'space') setSpace({ free: e.free, total: e.total })
    else if (e.type === 'item') {
      const i = e.item
      if (i.group === 'cat') setCats((c) => ({ ...c, [i.id]: i.bytes }))
      else if (i.group === 'app') setApps((a) => [...a, i])
      else setFiles((f) => [...f, i])
    } else if (e.type === 'step') {
      setSteps((s) => ({ ...s, [e.id]: e }))
      if (e.status !== 'run') blip(e.status === 'fail' ? 'fail' : 'ok')
    } else if (e.type === 'error') toast(e.msg)
  }), [toast])

  const scan = async () => {
    setBusy('scan'); setCats({}); setApps([]); setFiles([]); setSteps({})
    setSel(new Set(CLEAN_CATEGORIES.filter((c) => !c.deep).map((c) => c.id)))
    try { await window.misery.clean.run('scan'); setScanned(true) } catch (e) { toast((e as Error).message) }
    setBusy(null)
  }

  const clean = async () => {
    setConfirm(false); setBusy('clean'); setSteps({})
    const dry = localStorage.getItem('misery.dry') === '1'
    let freed = 0
    const off = window.misery.clean.onEvent((e) => { if (e.type === 'step' && e.status === 'ok') freed += e.bytes ?? 0 })
    try {
      await window.misery.clean.run(dry ? 'dry' : 'clean', [...sel])
      const msg = dry ? tr('Simulation finished: nothing was deleted') : `${tr('Cleanup finished')}: ${size(freed)}`
      toast(msg); log('SYSTEM', msg)
    } catch (e) { toast((e as Error).message) }
    off()
    setSel(new Set())
    setBusy(null)
  }

  const uninstall = async (a: App) => {
    try { await window.misery.clean.run('uninstall', [a.id]); log('SYSTEM', `${tr('Uninstaller opened')}: ${a.name}`) } catch (e) { toast((e as Error).message) }
  }

  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n })
  const pickedFiles = files.filter((f) => sel.has(f.id))
  const total = useMemo(() => [...sel].reduce((n, id) => n + (cats[id] ?? files.find((f) => f.id === id)?.bytes ?? 0), 0), [sel, cats, files])
  const used = space ? 1 - space.free / space.total : 0

  const row = (id: string, title: string, desc: string, bytes: number | null | undefined, locked = false): ReactNode => {
    const on = sel.has(id), st = steps[id], done = st?.status === 'ok'
    return (
      <button key={id} disabled={!!busy || locked || !scanned || done} aria-pressed={on} onClick={() => toggle(id)}
        className={`flex w-full items-center gap-3 rounded border px-3 py-2.5 text-left transition-colors duration-100 ${on ? 'border-white/25 bg-white/[0.05]' : 'border-line hover:border-white/15'} ${locked ? 'opacity-50' : ''}`}>
        <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-sm border ${on ? 'border-fg bg-fg text-ob-0' : 'border-white/20 text-fg-3'}`}>
          {locked ? <Lock size={9} /> : on ? <Check size={11} strokeWidth={3} /> : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium" title={title}>{title}</span>
          {desc && <span className="block text-[11px] text-fg-3">{desc}</span>}
          {st?.status === 'fail' && <span className="block text-[11px] text-[#ff6b78]">{st.msg}</span>}
          {done && !!st.skipped && <span className="block text-[11px] text-amber-400">{st.skipped} {t('in use, skipped')}</span>}
        </span>
        <span className={`num shrink-0 text-[12px] ${done ? 'text-emerald-400' : 'text-fg-2'}`}>
          {st?.status === 'run' ? <RefreshCw size={12} className="animate-spin" /> : done ? `−${size(st.bytes)}` : size(bytes)}
        </span>
      </button>
    )
  }

  return (
    <div className="space-y-5">
      <HudCard title={t('Extreme Cleanup')} right={
        <button className={ghost} onClick={scan} disabled={!!busy}>
          {busy === 'scan' ? <RefreshCw size={12} className="animate-spin" /> : <ScanSearch size={12} />} {t(busy === 'scan' ? 'Scanning…' : 'Scan C:')}
        </button>
      }>
        <p className="text-xs text-fg-3">{t('Scan first, then choose what goes. Windows, Valorant, Vanguard, drivers and dev tools are always protected.')}</p>
        {space && (
          <div className="mt-4">
            <div className="num mb-1.5 flex justify-between text-[11px] text-fg-2"><span>{size(space.free)} {t('free')}</span><span>{size(space.total)}</span></div>
            <div className="h-1.5 overflow-hidden rounded bg-white/[0.06]">
              <motion.div className="h-full origin-left bg-fg" initial={{ scaleX: 0 }} animate={{ scaleX: used }} transition={SPRING_MICRO} style={{ backgroundColor: used > 0.9 ? '#ff2a3d' : undefined }} />
            </div>
          </div>
        )}
      </HudCard>

      {(scanned || busy === 'scan') && <>
        <HudCard title={t('System junk')} right={
          <button className={ghost} disabled={!!busy} onClick={() => setSel((s) => new Set([...s, ...CLEAN_CATEGORIES.map((c) => c.id)]))}>{t('Select all')}</button>
        }>
          <div className="grid gap-2 lg:grid-cols-2">{CLEAN_CATEGORIES.map((c) => row(c.id, t(c.title), t(c.desc), cats[c.id]))}</div>
        </HudCard>

        <HudCard title={t('Large personal files')}>
          <p className="mb-3 text-xs text-fg-3">{t('Items over 20 MB in your personal folders. Nothing here is selected for you, and deleting skips the Recycle Bin.')}</p>
          <div className="space-y-2">{[...files].sort(bySize).map((f) => row(f.id, f.name, f.locked ? t('Protected: contains a project, Valorant or tools') : '', f.bytes, f.locked))}</div>
          {scanned && !files.length && <p className="text-xs text-fg-3">{t('Nothing found.')}</p>}
        </HudCard>

        <HudCard title={t('Installed programs')}>
          <p className="mb-3 text-xs text-fg-3">{t("Opens each program's own uninstaller. Scan again afterwards.")}</p>
          <div className="space-y-2">
            {apps.filter((a) => !a.locked).sort(bySize).map((a) => (
              <div key={a.id} className="flex items-center gap-3 rounded border border-line px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{a.name}</span>
                <span className="num text-[12px] text-fg-2">{size(a.bytes)}</span>
                <button className={ghost} disabled={!!busy} onClick={() => uninstall(a)}>{t('Uninstall')}</button>
              </div>
            ))}
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-fg-3"><Lock size={10} /> {apps.filter((a) => a.locked).length} {t('protected programs hidden')}</p>
        </HudCard>

        <div className="sticky bottom-0 z-10 flex items-center justify-between rounded-md border border-line bg-ob-1/95 px-5 py-3 backdrop-blur-md">
          <div className="num text-[13px]">{sel.size} {t('selected')} · {size(total)}</div>
          <button className={danger} disabled={!!busy || !scanned || !sel.size} onClick={() => setConfirm(true)}>
            {busy === 'clean' ? <RefreshCw size={12} className="animate-spin" /> : <Trash2 size={12} />} {t(busy === 'clean' ? 'Cleaning…' : 'Clean')}
          </button>
        </div>
      </>}

      <AnimatePresence>
        {confirm && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 grid place-items-center bg-black/70" onClick={() => setConfirm(false)}>
            <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="w-[460px] rounded-md border border-line bg-ob-1 p-5">
              <h3 className="flex items-center gap-2 text-[15px] font-semibold"><TriangleAlert size={16} className="text-[#ff2a3d]" /> {t('Delete permanently?')}</h3>
              <p className="mt-2 text-[13px] text-fg-2">{sel.size} {t('selected')} · {size(total)}. {t('This cannot be undone.')}</p>
              {pickedFiles.length > 0 && (
                <div data-lenis-prevent className="mt-3 max-h-44 overflow-y-auto rounded border border-line p-3 text-[12px] text-fg-2">
                  <div className="mb-1 font-semibold text-fg">{t('Personal files')}</div>
                  {pickedFiles.map((f) => <div key={f.id} className="break-all">{f.name} · {size(f.bytes)}</div>)}
                </div>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <button autoFocus className={ghost} onClick={() => setConfirm(false)}><X size={12} /> {t('Cancel')}</button>
                <button className={danger} onClick={clean}><Trash2 size={12} /> {t('Delete')}</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
