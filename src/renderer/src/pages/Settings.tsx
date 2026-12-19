import { motion } from 'framer-motion'
import { Ban, FolderOpen, Film, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { APPEARANCE_DEFAULTS, BG_PRESETS, type Appearance } from '../../../shared/appearance'
import { HudCard } from '../components/HudCard'
import { Slider } from '../components/Slider'
import { Badge, Toggle } from '../components/Toggle'
import { useApp } from '../state'
import { t as tr, useT, type Lang } from '../i18n'

interface Prefs { launchOnStartup: boolean; minimizeToTray: boolean; discordRpc: boolean; performanceMode: boolean; reduceMotion: boolean }

export function Settings() {
  const [sounds, setSounds] = useState(() => localStorage.getItem('misery.sounds') === '1')
  const { appearance: a, lang, set, log, toast } = useApp()
  const t = useT()
  const [prefs, setPrefs] = useState<Prefs | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    window.misery.config.get().then((c) => setPrefs(c))
  }, [])

  /** Live in the UI immediately; persisted shortly after the last change. */
  const update = (p: Partial<Appearance>, persistNow = false) => {
    const next = { ...useApp.getState().appearance, ...p }
    set({ appearance: next })
    clearTimeout(saveTimer.current)
    if (persistNow) window.misery.bg.set(next)
    else saveTimer.current = setTimeout(() => window.misery.bg.set(next), 300)
  }

  const choose = (p: Partial<Appearance>, label: string) => {
    update(p, true)
    log('SYSTEM', `${tr('Appearance & Background')}: ${label}`)
  }

  const pickFile = async () => {
    const r = await window.misery.bg.pick()
    if (!r) return
    if ('error' in r) return toast(tr(r.error))
    choose({ bgKind: r.kind, bgValue: r.url, bgName: r.name }, r.name)
    toast(tr('Background updated'))
  }

  const setPref = async (k: keyof Prefs, v: boolean) => {
    setPrefs((p) => (p ? { ...p, [k]: v } : p))
    await window.misery.config.set({ [k]: v })
    if (k === 'reduceMotion' || k === 'performanceMode') set({ [k]: v })
    log('SYSTEM', `${tr(LABELS[k])}: ${tr(v ? 'on' : 'off')}`)
  }

  const custom = a.bgKind === 'image' || a.bgKind === 'video'

  return (
    <div className="space-y-5">
      <HudCard
        title={t('Appearance & Background')}
        right={
          <button
            onClick={() => {
              choose({ ...APPEARANCE_DEFAULTS }, 'default')
              toast(tr('Background reset'))
            }}
            className="flex items-center gap-1.5 rounded border border-line bg-ob-2/70 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-2 transition-colors hover:border-white/20 hover:text-fg"
          >
            <RotateCcw size={12} /> {t('Reset')}
          </button>
        }
      >
        <div className="grid grid-cols-4 gap-3">
          {BG_PRESETS.map((p) => (
            <BgTile key={p.id} name={p.name} active={a.bgKind === 'preset' && a.bgValue === p.id} onClick={() => choose({ bgKind: 'preset', bgValue: p.id, bgName: p.name }, p.name)}>
              <div className="absolute inset-0" style={{ background: p.css.replace('46vh', '60%') }} />
            </BgTile>
          ))}
          <BgTile name={custom ? a.bgName : t('Custom file')} active={custom} onClick={pickFile}>
            {a.bgKind === 'image' && <img src={a.bgValue} alt="" className="absolute inset-0 h-full w-full object-cover" />}
            {a.bgKind === 'video' && <video src={a.bgValue} muted loop autoPlay playsInline className="absolute inset-0 h-full w-full object-cover" />}
            {!custom && (
              <div className="absolute inset-0 grid place-items-center text-fg-3">
                <div className="flex flex-col items-center gap-1">
                  <FolderOpen size={18} />
                  <span className="text-[9px] uppercase tracking-[0.14em]">PNG · JPG · WebP · GIF · MP4 · WebM</span>
                </div>
              </div>
            )}
            {a.bgKind === 'video' && <Film size={12} className="absolute right-1.5 top-1.5 text-fg" />}
          </BgTile>
          <BgTile name={t('No background')} active={a.bgKind === 'none'} onClick={() => choose({ bgKind: 'none', bgValue: '', bgName: 'None' }, 'none')}>
            <div className="absolute inset-0 grid place-items-center bg-ob-0 text-fg-3">
              <Ban size={18} />
            </div>
          </BgTile>
        </div>
      </HudCard>

      <div className="grid grid-cols-2 gap-5">
        <HudCard title={t('Background Controls')}>
          <div className={`space-y-5 ${a.bgKind === 'none' ? 'pointer-events-none opacity-40' : ''}`}>
            <Slider label={t('Blur')} value={a.blur} defaultValue={APPEARANCE_DEFAULTS.blur} min={0} max={40} unit="px" onChange={(v) => update({ blur: v })} />
            <Slider label={t('Brightness / Clarity')} value={a.brightness} defaultValue={APPEARANCE_DEFAULTS.brightness} min={0} max={150} unit="%" onChange={(v) => update({ brightness: v })} />
            <Slider label={t('Opacity')} value={a.opacity} defaultValue={APPEARANCE_DEFAULTS.opacity} min={0} max={100} unit="%" onChange={(v) => update({ opacity: v })} />
          </div>
          <div className="mt-5 space-y-5 border-t border-line pt-5">
            <Row title={t('Tactical Grid Overlay')} desc={t('Faint HUD grid lines behind the interface')} on={a.grid} onChange={(v) => update({ grid: v }, true)} />
            <Slider label={t('Grid Opacity')} value={a.gridOpacity} defaultValue={APPEARANCE_DEFAULTS.gridOpacity} min={0} max={100} unit="%" disabled={!a.grid} onChange={(v) => update({ gridOpacity: v })} />
          </div>
        </HudCard>

        <HudCard title={t('General & Performance')}>
          {prefs && (
            <div className="divide-y divide-line">
              <div className="flex items-center justify-between gap-4 pb-3.5">
                <div>
                  <div className="text-[12px] font-semibold uppercase tracking-[0.12em]">{t('Language')}</div>
                  <div className="mt-0.5 text-xs text-fg-3">{t('Interface language')}</div>
                </div>
                <div className="flex rounded border border-line p-0.5">
                  {(['pt-BR', 'en'] as Lang[]).map((l) => (
                    <button
                      key={l}
                      onClick={() => {
                        set({ lang: l })
                        window.misery.config.set({ language: l })
                      }}
                      className={`relative rounded-sm px-3 py-1 text-[10px] font-semibold tracking-[0.12em] transition-colors ${lang === l ? 'text-ob-0' : 'text-fg-3 hover:text-fg-2'}`}
                    >
                      {lang === l && <motion.span layoutId="lang-pill" className="absolute inset-0 rounded-sm bg-fg" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}
                      <span className="relative">{l === 'pt-BR' ? 'PORTUGUÊS (BR)' : 'ENGLISH'}</span>
                    </button>
                  ))}
                </div>
              </div>
              <Row title={t(LABELS.launchOnStartup)} desc={t('Start MISERY when you sign in to Windows')} on={prefs.launchOnStartup} onChange={(v) => setPref('launchOnStartup', v)} />
              <Row title={t(LABELS.minimizeToTray)} desc={t('Closing the window keeps MISERY running in the tray')} on={prefs.minimizeToTray} onChange={(v) => setPref('minimizeToTray', v)} />
              <Row title={t(LABELS.discordRpc)} desc={t('Shows "Using MISERY" on your Discord profile')} on={prefs.discordRpc} onChange={(v) => setPref('discordRpc', v)} />
              <Row title={t(LABELS.performanceMode)} desc={t('Pauses background video and effects while MISERY is minimized or a game has focus')} on={prefs.performanceMode} onChange={(v) => setPref('performanceMode', v)} />
              <Row title={t(LABELS.reduceMotion)} desc={t('Turns off animations throughout the app')} on={prefs.reduceMotion} onChange={(v) => setPref('reduceMotion', v)} />
              <Row title={t('Interface Sounds')} desc={t('Subtle clicks and charge sounds (Aggressive Mode)')} on={sounds} onChange={(v) => { localStorage.setItem('misery.sounds', v ? '1' : '0'); setSounds(v) }} />
            </div>
          )}
        </HudCard>
      </div>
    </div>
  )
}

const LABELS: Record<keyof Prefs, string> = {
  launchOnStartup: 'Launch on Windows startup',
  minimizeToTray: 'Minimize to system tray',
  discordRpc: 'Discord Rich Presence',
  performanceMode: 'Performance Mode',
  reduceMotion: 'Reduce Motion'
}

function Row({ title, desc, on, onChange }: { title: string; desc: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
      <div>
        <div className="text-[12px] font-semibold uppercase tracking-[0.12em]">{title}</div>
        <div className="mt-0.5 text-xs text-fg-3">{desc}</div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <Badge on={on} />
        <Toggle on={on} onChange={onChange} />
      </div>
    </div>
  )
}

function BgTile({ name, active, onClick, children }: { name: string; active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} onClick={onClick} className="text-left">
      <div className={`relative aspect-video overflow-hidden rounded border transition-colors ${active ? 'border-fg shadow-[0_0_14px_rgba(255,255,255,0.12)]' : 'border-line hover:border-white/25'}`}>
        {children}
      </div>
      <div className={`mt-1.5 truncate text-[10px] font-semibold uppercase tracking-[0.14em] ${active ? 'text-fg' : 'text-fg-3'}`}>{name}</div>
    </motion.button>
  )
}
