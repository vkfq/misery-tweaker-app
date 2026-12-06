import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Keyboard, Lock, Power, RotateCcw, Save, Trash2, Unlock, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { BUILDER_DEFAULTS, CROSSHAIR_DEFAULTS, type BuilderParams, type CrosshairState, type SavedCrosshair } from '../../../shared/crosshair'
import { buildCrosshair, LIBRARY } from '../crosshairs'
import { HudCard } from '../components/HudCard'
import { Slider } from '../components/Slider'
import { Badge, Toggle } from '../components/Toggle'
import { useApp } from '../state'
import { SPRING_PILL } from '../motion'
import { CodeBar } from '../components/CodeBar'
import { crosshairCode, parseCrosshair } from '../codes'
import { t as tr, useT } from '../i18n'

const MAX_UPLOAD = 2 * 1024 * 1024
const SWATCHES = ['#00ff88', '#00ffff', '#ffffff', '#ffee00', '#ff2bd6', '#ff3b3b', '#7c5cff', '#000000']

export function Crosshair() {
  const { crosshairActive, set, log, toast } = useApp()
  const t = useT()
  const [s, setS] = useState<CrosshairState | null>(null)
  const [saved, setSaved] = useState<SavedCrosshair[]>([])
  const [hotkey, setHotkey] = useState('')
  const [nat, setNat] = useState({ w: 0, h: 0 })
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    window.misery.crosshair.get().then((r) => {
      const st = { ...r.state, builder: { ...BUILDER_DEFAULTS, ...(r.state.builder ?? {}) } }
      setS(st.src ? st : { ...st, src: LIBRARY[0].src, name: LIBRARY[0].name })
      setSaved(r.saved)
      setHotkey(r.hotkey)
    })
  }, [])

  // A game profile switched the crosshair from main: mirror it here.
  useEffect(() => window.misery.profiles.onApplied((v) => setS({ ...v.crosshair, builder: { ...BUILDER_DEFAULTS, ...(v.crosshair.builder ?? {}) } })), [])

  useEffect(() => {
    const fn = (e: Event) => setS((e as CustomEvent<CrosshairState>).detail)
    window.addEventListener('misery:crosshair', fn)
    return () => window.removeEventListener('misery:crosshair', fn)
  }, [])

  // Push every change to the live overlay.
  useEffect(() => {
    if (s) window.misery.crosshair.update(s)
  }, [s])

  if (!s) return null
  const patch = (p: Partial<CrosshairState>) => setS((cur) => (cur ? { ...cur, ...p } : cur))

  const setWidth = (w: number) => patch(s.lockAspect ? { width: w, height: w } : { width: w })
  const setHeight = (h: number) => patch(s.lockAspect ? { width: h, height: h } : { height: h })
  const pick = (name: string, src: string) => {
    patch({ name, src })
    log('CROSSHAIR', `${tr('Preset loaded')}: "${name}"`)
    toast(`${tr('Preset loaded')}: "${name}"`)
  }
  const builderSrc = buildCrosshair(s.builder)
  const editBuilder = (p: Partial<BuilderParams>) => {
    const builder = { ...s.builder, ...p }
    patch({ builder, src: buildCrosshair(builder), name: tr('Custom') })
  }

  const toggleActive = async (v?: boolean) => {
    const next = await window.misery.crosshair.toggle(v)
    set({ crosshairActive: next })
    log('CROSSHAIR', `${tr('External Crosshair')}: ${tr(next ? 'Active' : 'Off')}`)
  }

  const restore = () => {
    patch({ ...CROSSHAIR_DEFAULTS })
    log('CROSSHAIR', tr('Geometry restored'))
    toast(tr('Geometry restored'))
  }

  const upload = (f: File | undefined) => {
    if (!f) return
    if (!/^image\/(png|svg\+xml|webp)$/.test(f.type)) return toast(t('Use a PNG, SVG or WebP file'))
    if (f.size > MAX_UPLOAD) return toast(t('Image is larger than 2 MB'))
    const reader = new FileReader()
    reader.onload = () => pick(f.name.replace(/\.[^.]+$/, ''), reader.result as string)
    reader.readAsDataURL(f)
  }

  const saveCurrent = async () => {
    if (!s.src) return
    if (saved.some((x) => x.src === s.src)) return toast(t('Already saved'))
    const base = s.name.replace(/^Crosshair (\d+)$/, `${t('Custom')} $1`) || t('Custom')
    const item: SavedCrosshair = { id: crypto.randomUUID(), name: base, src: s.src }
    setSaved(await window.misery.crosshair.setSaved([...saved, item]))
    log('CROSSHAIR', `${t('Save')}: "${item.name}"`)
    toast(`${t('Save')}: "${item.name}"`)
  }

  const remove = (id: string) => {
    const prev = saved
    const item = prev.find((x) => x.id === id)
    const next = prev.filter((x) => x.id !== id)
    setSaved(next)
    useApp.getState().undoable(`${tr('Deleted')}: "${item?.name ?? ''}"`, tr('Undo'), () => window.misery.crosshair.setSaved(next), () => setSaved(prev))
  }

  const pw = Math.round((nat.w * s.width) / 100)
  const ph = Math.round((nat.h * s.height) / 100)
  const upscaled = nat.w > 0 && Math.max(nat.w, nat.h) < 48 && Math.max(s.width, s.height) > 300
  const b = s.builder

  return (
    <div className="space-y-5">
      <HudCard
        title={t('External Crosshair')}
        right={
          <div className="flex items-center gap-2">
            <button onClick={restore} className="flex items-center gap-1.5 rounded border border-line bg-ob-2/70 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-2 transition-colors hover:border-white/20 hover:text-fg">
              <RotateCcw size={12} /> {t('Restore')}
            </button>
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => toggleActive()}
              className={`flex items-center gap-1.5 rounded border px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] transition-colors ${crosshairActive ? 'border-line bg-ob-2 text-fg hover:border-white/25' : 'border-fg bg-fg text-ob-0 hover:bg-white'}`}
            >
              <Power size={12} /> {t(crosshairActive ? 'Deactivate' : 'Activate')}
            </motion.button>
          </div>
        }
      >
        <p className="text-xs text-fg-3">{t('A click-through overlay that sits above your game. It never touches game memory or files.')}</p>
      </HudCard>

      <div className="grid grid-cols-[1.1fr_1fr] gap-5">
        <div className="space-y-5">
          <HudCard title={t('Preview')} right={<span className="num text-[11px] text-fg-2">{pw}×{ph}px</span>}>
            <div className="checker relative grid h-56 place-items-center overflow-hidden rounded border border-line">
              <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-white/[0.04]" />
              <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-white/[0.04]" />
              {s.src && (
                <img
                  src={s.src}
                  alt=""
                  onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                  style={{
                    width: pw / devicePixelRatio || undefined,
                    height: ph / devicePixelRatio || undefined,
                    maxWidth: 'none',
                    opacity: s.opacity / 100,
                    transform: `translate(${s.x / devicePixelRatio}px, ${s.y / devicePixelRatio}px)`,
                    imageRendering: s.width > 100 || s.height > 100 ? 'pixelated' : 'auto'
                  }}
                />
              )}
            </div>
            <AnimatePresence>
              {upscaled && (
                <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-3 flex items-center gap-2 text-[11px] text-amber-400/90">
                  <AlertTriangle size={12} /> {t('Small image scaled up a lot. Edges will look blocky. Use a larger source image.')}
                </motion.p>
              )}
            </AnimatePresence>
          </HudCard>

          <HudCard title={t('Builder')} right={<Tile small src={builderSrc} label="" active={s.src === builderSrc} onClick={() => patch({ src: builderSrc, name: tr('Custom') })} />}>
            <div className="space-y-4">
              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-fg-2">{t('Color')}</div>
                <div className="flex items-center gap-2">
                  {SWATCHES.map((c) => (
                    <button
                      key={c}
                      aria-label={c}
                      onClick={() => editBuilder({ color: c })}
                      className={`h-6 w-6 rounded-sm border transition-transform hover:scale-110 ${b.color.toLowerCase() === c ? 'border-fg ring-1 ring-fg ring-offset-2 ring-offset-ob-1' : 'border-line'}`}
                      style={{ background: c }}
                    />
                  ))}
                  <label className="relative ml-1 h-6 w-6 cursor-pointer overflow-hidden rounded-sm border border-line" style={{ background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}>
                    <input type="color" value={b.color} onChange={(e) => editBuilder({ color: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" />
                  </label>
                  <span className="num ml-auto text-[11px] text-fg-3">{b.color.toUpperCase()}</span>
                </div>
              </div>
              <Slider label={t('Thickness')} value={b.thickness} min={1} max={10} unit="px" defaultValue={BUILDER_DEFAULTS.thickness} onChange={(v) => editBuilder({ thickness: v })} />
              <Slider label={t('Length')} value={b.length} min={0} max={30} unit="px" defaultValue={BUILDER_DEFAULTS.length} onChange={(v) => editBuilder({ length: v })} />
              <Slider label={t('Gap')} value={b.gap} min={0} max={20} unit="px" disabled={b.length === 0} defaultValue={BUILDER_DEFAULTS.gap} onChange={(v) => editBuilder({ gap: v })} />
              <SwitchRow label={t('Outline')} on={b.outline} onChange={(v) => editBuilder({ outline: v })} />
              {b.outline && <Slider label={t('Outline thickness')} value={b.outlineThickness} min={1} max={4} unit="px" defaultValue={BUILDER_DEFAULTS.outlineThickness} onChange={(v) => editBuilder({ outlineThickness: v })} />}
              <SwitchRow label={t('Center dot')} on={b.dot} onChange={(v) => editBuilder({ dot: v })} />
              {b.dot && <Slider label={t('Dot size')} value={b.dotSize} min={1} max={10} unit="px" defaultValue={BUILDER_DEFAULTS.dotSize} onChange={(v) => editBuilder({ dotSize: v })} />}
              <SwitchRow label={t('T-style (no top arm)')} on={b.tStyle} onChange={(v) => editBuilder({ tStyle: v })} />
            </div>
          </HudCard>

          <HudCard title={t('Library')}>
            <div className="grid grid-cols-5 gap-2">
              {LIBRARY.map((c) => (
                <Tile key={c.name} ring="xh-lib" label={c.name.replace('Crosshair ', '')} src={c.src} active={s.src === c.src} onClick={() => pick(c.name, c.src)} />
              ))}
            </div>
          </HudCard>

          <HudCard
            title={t('Saved')}
            right={
              <div className="flex gap-2">
                <SmallBtn onClick={() => fileRef.current?.click()}><Upload size={11} /> {t('Upload PNG')}</SmallBtn>
                <SmallBtn onClick={saveCurrent}><Save size={11} /> {t('Save')}</SmallBtn>
              </div>
            }
          >
            <input ref={fileRef} type="file" accept="image/png,image/svg+xml,image/webp" className="hidden" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
            <div className="mb-3">
              <CodeBar
                onCopy={() => {
                  const r = crosshairCode(s)
                  log('CROSSHAIR', tr('Crosshair code copied'))
                  toast(tr(r.imageDropped ? 'Image too large for a code: copied geometry and builder' : 'Crosshair code copied'))
                  return r.code
                }}
                onImport={(code) => {
                  const st = parseCrosshair(code)
                  if (!st) { toast(tr('Invalid code')); return false }
                  setS(st)
                  log('CROSSHAIR', `${tr('Code imported')}: "${st.name}"`)
                  toast(tr('Code imported'))
                  return true
                }}
              />
            </div>
            {saved.length === 0 ? (
              <p className="text-xs text-fg-3">{t('Upload a PNG, SVG or WebP with a transparent background, or save the current one.')}</p>
            ) : (
              <div className="grid grid-cols-5 gap-2">
                {saved.map((c) => (
                  <div key={c.id} className="group/t relative">
                    <Tile ring="xh-saved" label={c.name} src={c.src} active={s.src === c.src} onClick={() => pick(c.name, c.src)} />
                    <button onClick={() => remove(c.id)} aria-label={`${t('Delete')} ${c.name}`} className="absolute right-1 top-1 hidden rounded bg-ob-0/90 p-1 text-fg-3 hover:text-red-400 group-hover/t:block">
                      <Trash2 size={10} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </HudCard>
        </div>

        <div className="space-y-5">
          <HudCard title={t('Geometry')}>
            <div className="space-y-5">
              <Slider label={t('Width')} value={s.width} min={10} max={800} unit="%" detents={[100]} defaultValue={100} onChange={setWidth} />
              <button
                onClick={() => patch({ lockAspect: !s.lockAspect, height: s.lockAspect ? s.height : s.width })}
                className={`flex items-center gap-2 rounded border px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors ${s.lockAspect ? 'border-line text-fg-2 hover:text-fg' : 'border-fg/60 bg-white/[0.05] text-fg'}`}
              >
                {s.lockAspect ? <Lock size={12} /> : <Unlock size={12} />} {t('Aspect ratio')} · {t(s.lockAspect ? 'Locked' : 'Unlocked')}
              </button>
              <Slider label={t('Height')} value={s.height} min={10} max={800} unit="%" detents={[100]} defaultValue={100} onChange={setHeight} />
              <Slider label={t('Opacity')} value={s.opacity} min={5} max={100} unit="%" defaultValue={100} onChange={(v) => patch({ opacity: v })} />
              <Slider label={t('Position X')} value={s.x} min={-500} max={500} unit="px" detents={[0]} defaultValue={0} onChange={(v) => patch({ x: v })} />
              <Slider label={t('Position Y')} value={s.y} min={-500} max={500} unit="px" detents={[0]} defaultValue={0} onChange={(v) => patch({ y: v })} />
            </div>
          </HudCard>

          <HudCard>
            <div className="flex items-center justify-between">
              <div>
                <div className="label">{t('Show Crosshair')}</div>
                <div className={`mt-1 flex items-center gap-1.5 text-xs ${crosshairActive ? 'text-emerald-400' : 'text-fg-3'}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${crosshairActive ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-fg-3'}`} />
                  {t(crosshairActive ? 'Active' : 'Inactive')}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Badge on={crosshairActive} />
                <Toggle on={crosshairActive} onChange={(v) => toggleActive(v)} />
              </div>
            </div>
            <div className="mt-5 border-t border-line pt-5">
              <HotkeyRecorder
                value={hotkey}
                onChange={async (accel) => {
                  const ok = await window.misery.crosshair.setHotkey(accel)
                  if (ok) {
                    setHotkey(accel)
                    toast(`${tr('Hotkey set to')} ${accel}`)
                  } else toast(`${accel} ${tr('is taken by another app')}`)
                }}
              />
            </div>
          </HudCard>

          <p className="px-1 text-[11px] leading-relaxed text-fg-3">{t('To appear in clips, play in Borderless Windowed mode and use Display Capture.')}</p>
        </div>
      </div>
    </div>
  )
}

function SwitchRow({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fg-2">{label}</span>
      <Toggle on={on} onChange={onChange} />
    </div>
  )
}

function Tile({ src, label, active, onClick, small, ring }: { src: string; label: string; active: boolean; onClick: () => void; small?: boolean; ring?: string }) {
  return (
    <motion.button
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      title={label}
      className={`checker relative grid aspect-square place-items-center overflow-hidden rounded border transition-colors ${small ? 'h-10 w-10' : 'w-full'} ${active && !ring ? 'border-fg' : 'border-line hover:border-white/25'}`}
    >
      {active && ring && <motion.span layoutId={ring} transition={SPRING_PILL} className="pointer-events-none absolute inset-0 rounded border border-fg shadow-[inset_0_0_12px_rgba(255,255,255,0.12)]" />}
      <img src={src} alt="" className="max-h-[60%] max-w-[60%] object-contain [image-rendering:pixelated]" />
      {label && <span className="num absolute bottom-0.5 left-1 max-w-[90%] truncate text-[9px] text-fg-3">{label}</span>}
    </motion.button>
  )
}

function SmallBtn({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center gap-1.5 rounded border border-line bg-ob-2/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-2 transition-colors hover:border-white/20 hover:text-fg">
      {children}
    </button>
  )
}

const KEY_NAMES: Record<string, string> = { ' ': 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Escape: 'Esc' }

function HotkeyRecorder({ value, onChange }: { value: string; onChange: (accel: string) => void }) {
  const t = useT()
  const [rec, setRec] = useState(false)
  const cb = useRef(onChange)
  cb.current = onChange

  useEffect(() => {
    if (!rec) return
    window.misery.crosshair.pauseHotkey(true) // don't fire the old hotkey while recording
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault()
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return
      if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.shiftKey) return setRec(false)
      const key = KEY_NAMES[e.key] ?? (e.key.length === 1 ? e.key.toUpperCase() : e.key)
      const isF = /^F\d{1,2}$/.test(key)
      if (!e.ctrlKey && !e.altKey && !isF) return // needs a modifier unless it's an F-key
      const accel = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', key].filter(Boolean).join('+')
      setRec(false)
      cb.current(accel)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.misery.crosshair.pauseHotkey(false)
    }
  }, [rec])

  return (
    <div className="flex items-center justify-between">
      <div>
        <div className="label">{t('Global Hotkey')}</div>
        <div className="mt-1 text-xs text-fg-3">{t('Toggles the overlay in-game')}</div>
      </div>
      <button
        onClick={() => setRec((r) => !r)}
        className={`num flex min-w-36 items-center justify-center gap-2 rounded border px-3 py-1.5 text-xs transition-colors ${rec ? 'animate-pulse border-fg text-fg' : 'border-line text-fg-2 hover:border-white/25'}`}
      >
        <Keyboard size={12} />
        {rec ? t('Press keys… (Esc)') : value.split('+').join(' + ')}
      </button>
    </div>
  )
}
