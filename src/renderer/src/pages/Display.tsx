import { AnimatePresence, motion } from 'framer-motion'
import { MonitorX, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { isNeutral, NEUTRAL, PRESETS, type DisplayLook, type SavedLook } from '../../../shared/display'
import { HudCard } from '../components/HudCard'
import { Slider } from '../components/Slider'
import { useApp } from '../state'
import { SPRING_PILL } from '../motion'
import { CodeBar } from '../components/CodeBar'
import { Profiles } from '../components/Profiles'
import { lookCode, parseLook } from '../codes'
import { t as tr, useT } from '../i18n'

const same = (a: DisplayLook, b: DisplayLook) => a.sat === b.sat && a.temp === b.temp && a.gamma === b.gamma && a.contrast === b.contrast

/** Sends only the latest value; drops intermediate ones while a call is in flight. */
function useLatest<T>(fn: (v: T) => Promise<unknown>) {
  const busy = useRef(false)
  const next = useRef<{ v: T } | null>(null)
  return (v: T) => {
    next.current = { v }
    if (busy.current) return
    const pump = async () => {
      busy.current = true
      while (next.current) {
        const { v: cur } = next.current
        next.current = null
        await fn(cur)
      }
      busy.current = false
    }
    pump()
  }
}

export function Display() {
  const { log, toast } = useApp()
  const t = useT()
  const [look, setLook] = useState<DisplayLook | null>(null)
  const [saved, setSaved] = useState<SavedLook[]>([])
  const [ddc, setDdc] = useState<boolean | null>(null)
  const [bright, setBright] = useState(100)
  const [naming, setNaming] = useState<string | null>(null)
  const warned = useRef(false)

  useEffect(() => {
    window.misery.display.get().then((r) => {
      setLook(r.look)
      setSaved(r.saved)
      setDdc(r.info.ddc)
      if (r.info.brightness >= 0) setBright(r.info.brightness)
    })
    const fn = (e: Event) => setLook((e as CustomEvent<DisplayLook>).detail)
    window.addEventListener('misery:look', fn)
    const off = window.misery.profiles.onApplied((v) => setLook(v.look))
    return () => { off(); window.removeEventListener('misery:look', fn) }
  }, [])

  const push = useLatest(async (l: DisplayLook) => {
    const r = await window.misery.display.apply(l)
    if (!r.ok && !warned.current) {
      warned.current = true
      toast(tr(r.ramp === false ? 'Windows limited the gamma range. Try a gentler value.' : 'Saturation effect unavailable'))
    }
  })
  const pushBright = useLatest((v: number) => window.misery.display.brightness(v))

  if (!look) return null
  const change = (p: Partial<DisplayLook>) => {
    const l = { ...look, ...p }
    setLook(l)
    push(l)
  }
  const applyLook = (name: string, l: DisplayLook) => {
    setLook(l)
    push(l)
    log('DISPLAY', `${tr('Look applied')}: "${tr(name)}"`)
    toast(`${tr('Look applied')}: "${tr(name)}"`)
  }
  const restore = async () => {
    setLook(NEUTRAL)
    await window.misery.display.restore()
    log('DISPLAY', tr('Monitor restored'))
    toast(tr('Monitor restored'))
  }
  const saveLook = async () => {
    const name = (naming ?? '').trim() || `Look ${saved.length + 1}`
    setSaved(await window.misery.display.setSaved([...saved, { id: crypto.randomUUID(), name, look }]))
    setNaming(null)
    toast(`${tr('Save')}: "${name}"`)
  }

  const active = !isNeutral(look)

  return (
    <div className="space-y-5">
      <HudCard
        title={t('Display Calibration')}
        right={
          <div className="flex items-center gap-4">
            <span className={`flex items-center gap-1.5 text-xs ${active ? 'text-cyan-300' : 'text-fg-3'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${active ? 'animate-pulse bg-cyan-300 shadow-[0_0_8px_#67e8f9]' : 'bg-fg-3'}`} />
              {t(active ? 'Calibration active' : 'Recalibration stopped')}
            </span>
            <button onClick={restore} className="flex items-center gap-1.5 rounded border border-line bg-ob-2/70 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-2 transition-colors hover:border-white/20 hover:text-fg">
              <RotateCcw size={12} /> {t('Restore Monitor')}
            </button>
          </div>
        }
      >
        <p className="text-xs text-fg-3">{t('Changes apply live to every monitor. MISERY puts your original colors back when it closes.')}</p>
      </HudCard>

      <HudCard title={t('Presets')}>
        <div className="grid grid-cols-5 gap-3">
          {PRESETS.map((p) => (
            <LookTile key={p.name} ring="look-preset" name={t(p.name)} desc={t(p.desc)} look={p.look} active={same(look, p.look)} onClick={() => applyLook(p.name, p.look)} />
          ))}
        </div>
      </HudCard>

      <div className="grid grid-cols-[1.2fr_1fr] gap-5">
        <HudCard title={t('Calibration')}>
          <div className="space-y-5">
            <Slider label={t('Saturation')} value={look.sat} min={0} max={200} unit="%" detents={[100]} defaultValue={100} onChange={(v) => change({ sat: v })} />
            <Slider label={t('Temperature')} value={look.temp} min={3000} max={9500} step={100} unit="K" detents={[6500]} defaultValue={6500} onChange={(v) => change({ temp: v })} />
            <Slider label={t('Gamma')} value={look.gamma} min={0.5} max={2} step={0.01} unit="" detents={[1]} defaultValue={1} format={(v) => v.toFixed(2)} onChange={(v) => change({ gamma: Math.round(v * 100) / 100 })} />
            <Slider label={t('Contrast')} value={look.contrast} min={60} max={150} unit="%" detents={[100]} defaultValue={100} onChange={(v) => change({ contrast: v })} />
            <div className="border-t border-line pt-5">
              {ddc === false ? (
                <div className="flex items-start gap-3 rounded border border-line bg-ob-2/50 p-3">
                  <MonitorX size={16} className="mt-0.5 shrink-0 text-fg-3" />
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fg-2">{t('Brightness · Unavailable')}</div>
                    <div className="mt-1 text-xs text-fg-3">{t('This monitor does not allow software brightness control.')}</div>
                  </div>
                </div>
              ) : (
                <Slider
                  label={t('Brightness (DDC/CI)')}
                  value={bright}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={ddc === null}
                  onChange={(v) => {
                    setBright(v)
                    pushBright(v)
                  }}
                />
              )}
            </div>
          </div>
        </HudCard>

        <HudCard
          title={t('Personal Saves')}
          right={
            naming === null && (
              <button onClick={() => setNaming('')} className="flex items-center gap-1.5 rounded border border-line bg-ob-2/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-2 transition-colors hover:border-white/20 hover:text-fg">
                <Plus size={11} /> {t('Save Look')}
              </button>
            )
          }
        >
          <AnimatePresence>
            {naming !== null && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={(e) => {
                  e.preventDefault()
                  saveLook()
                }}
                className="mb-3 flex gap-2 overflow-hidden"
              >
                <input
                  autoFocus
                  value={naming}
                  onChange={(e) => setNaming(e.target.value)}
                  onKeyDown={(e) => e.key === 'Escape' && setNaming(null)}
                  placeholder={`Look ${saved.length + 1}`}
                  maxLength={24}
                  className="flex-1 rounded border border-line bg-ob-2 px-2.5 py-1.5 text-xs text-fg outline-none placeholder:text-fg-3 focus:border-white/25"
                />
                <button type="submit" className="rounded border border-fg bg-fg px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-ob-0">{t('Save')}</button>
              </motion.form>
            )}
          </AnimatePresence>
          <div className="mb-3">
            <CodeBar
              onCopy={() => { toast(tr('Look code copied')); return lookCode(look) }}
              onImport={(code) => {
                const l = parseLook(code)
                if (!l) { toast(tr('Invalid code')); return false }
                applyLook('Imported', l)
                return true
              }}
            />
          </div>
          {saved.length === 0 ? (
            <p className="text-xs text-fg-3">{t('Tune the sliders, then save the result here to switch back to it in one click.')}</p>
          ) : (
            <div className="space-y-2">
              {saved.map((s) => (
                <div key={s.id} className={`group/l flex items-center gap-3 rounded border px-3 py-2 transition-colors ${same(look, s.look) ? 'border-fg/60 bg-white/[0.04]' : 'border-line hover:border-white/20'}`}>
                  <Swatch look={s.look} />
                  <button className="flex-1 text-left" onClick={() => applyLook(s.name, s.look)}>
                    <div className="text-xs font-semibold">{s.name}</div>
                    <div className="num text-[10px] text-fg-3">
                      {s.look.sat}% · {s.look.temp}K · γ{s.look.gamma.toFixed(2)} · {s.look.contrast}%
                    </div>
                  </button>
                  <button
                    aria-label={`Delete ${s.name}`}
                    onClick={() => {
                      const prev = saved
                      const next = prev.filter((x) => x.id !== s.id)
                      setSaved(next)
                      useApp.getState().undoable(`${tr('Deleted')}: "${s.name}"`, tr('Undo'), () => window.misery.display.setSaved(next), () => setSaved(prev))
                    }}
                    className="hidden text-fg-3 hover:text-red-400 group-hover/l:block"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </HudCard>
      </div>

      <Profiles look={look} />
    </div>
  )
}

/** Approximates the look on a small gradient so presets are recognisable at a glance. */
function Swatch({ look, big }: { look: DisplayLook; big?: boolean }) {
  const warm = (6500 - look.temp) / 3500 // >0 warm, <0 cool
  return (
    <div
      className={`${big ? 'h-12 w-full' : 'h-7 w-7'} shrink-0 rounded-sm border border-line`}
      style={{
        background: 'linear-gradient(135deg, #e5484d 0%, #f5a524 25%, #30a46c 50%, #0091ff 75%, #1a1a1f 100%)',
        filter: `saturate(${look.sat}%) contrast(${look.contrast}%) brightness(${0.85 + (look.gamma - 1) * 0.5}) sepia(${Math.max(0, warm) * 0.6}) hue-rotate(${Math.min(0, warm) * 20}deg)`
      }}
    />
  )
}

function LookTile({ name, desc, look, active, onClick, ring }: { name: string; desc: string; look: DisplayLook; active: boolean; onClick: () => void; ring: string }) {
  return (
    <motion.button
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className={`relative flex flex-col gap-2.5 rounded border p-3 text-left transition-colors duration-100 ${active ? 'border-transparent' : 'border-line bg-ob-2/50 hover:border-white/20'}`}
    >
      {active && <motion.span layoutId={ring} transition={SPRING_PILL} className="pointer-events-none absolute inset-0 rounded border border-fg/70 bg-white/[0.05]" />}
      <Swatch look={look} big />
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em]">{name}</div>
        <div className="mt-0.5 text-[10px] leading-snug text-fg-3">{desc}</div>
      </div>
    </motion.button>
  )
}
