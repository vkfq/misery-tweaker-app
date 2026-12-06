import { Activity, Gauge, MousePointer2, Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { HudCard } from './HudCard'
import { useApp } from '../state'
import { useT } from '../i18n'

/** Live verified system state, read from the kernel/power API by the display helper (no extra processes). */
export function useSysInfo(every = 3000) {
  const [info, setInfo] = useState<{ timerMs: number; plan: string } | null>(null)
  const active = useApp((s) => s.windowActive)
  useEffect(() => {
    if (!active) return
    let alive = true
    const read = () => window.misery.sys.info().then((r) => alive && r.ok && setInfo({ timerMs: r.timerMs, plan: r.plan }))
    read()
    const id = setInterval(read, every)
    return () => { alive = false; clearInterval(id) }
  }, [active, every])
  return info
}

export function SysReadout() {
  const t = useT()
  const info = useSysInfo()
  const fast = info != null && info.timerMs <= 0.6
  return (
    <HudCard title={t('Live Status')}>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded border border-line bg-line">
        <Stat icon={<Zap size={12} />} label={t('Timer Resolution')} value={info ? `${info.timerMs.toFixed(2)} ms` : '—'} ok={fast} />
        <Stat icon={<Gauge size={12} />} label={t('Power Plan')} value={info?.plan || '—'} ok={!!info && /high|ultimate|alto|máximo|desempenho/i.test(info.plan)} />
      </div>
    </HudCard>
  )
}

export function Stat({ icon, label, value, ok }: { icon: React.ReactNode; label: string; value: string; ok: boolean }) {
  return (
    <div className="min-w-0 bg-ob-1 px-4 py-3">
      <div className="label flex items-center gap-1.5 text-[9px] text-fg-3">{icon} {label}</div>
      <div className="mt-1 flex items-center gap-2">
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${ok ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-fg-3'}`} />
        <span className="num truncate text-sm font-semibold">{value}</span>
      </div>
    </div>
  )
}

/** Counts coalesced pointer samples per second while the cursor moves inside the box. DOM writes only, no React renders per event. */
export function PollingTester() {
  const t = useT()
  const box = useRef<HTMLDivElement>(null)
  const hzEl = useRef<HTMLSpanElement>(null)
  const peakEl = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = box.current!
    let count = 0
    let start = 0
    let last = 0
    let peak = 0
    const onMove = (e: PointerEvent) => {
      const now = performance.now()
      if (now - last > 120) { count = 0; start = now } // movement paused: restart the window
      last = now
      count += e.getCoalescedEvents?.().length || 1
      const span = now - start
      if (span >= 250) {
        const hz = Math.round((count * 1000) / span)
        peak = Math.max(peak, hz)
        if (hzEl.current) hzEl.current.textContent = String(hz)
        if (peakEl.current) peakEl.current.textContent = String(peak)
        count = 0
        start = now
      }
    }
    el.addEventListener('pointermove', onMove)
    return () => el.removeEventListener('pointermove', onMove)
  }, [])
  return (
    <HudCard title={t('Polling Rate Test')}>
      <div className="flex items-stretch gap-4">
        <div ref={box} className="checker grid flex-1 cursor-crosshair place-items-center rounded border border-line py-8 text-xs text-fg-3">
          <span className="flex items-center gap-2"><MousePointer2 size={13} /> {t('Move your mouse quickly in circles here')}</span>
        </div>
        <div className="grid w-40 grid-rows-2 gap-px overflow-hidden rounded border border-line bg-line">
          <div className="bg-ob-1 px-4 py-2">
            <div className="label flex items-center gap-1.5 text-[9px] text-fg-3"><Activity size={11} /> {t('Current')}</div>
            <div className="num text-xl font-semibold"><span ref={hzEl}>0</span> <span className="text-xs text-fg-3">Hz</span></div>
          </div>
          <div className="bg-ob-1 px-4 py-2">
            <div className="label text-[9px] text-fg-3">{t('Peak')}</div>
            <div className="num text-xl font-semibold"><span ref={peakEl}>0</span> <span className="text-xs text-fg-3">Hz</span></div>
          </div>
        </div>
      </div>
    </HudCard>
  )
}
