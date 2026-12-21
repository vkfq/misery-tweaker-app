import { motion } from 'framer-motion'
import { ArrowUpRight, Image as ImageIcon, Crosshair, Monitor, Settings, SlidersHorizontal, User } from 'lucide-react'
import { HudCard } from '../components/HudCard'
import { Counter, useUptime } from '../components/Counter'
import { useApp, type Page } from '../state'
import { useT } from '../i18n'
import { useSysInfo } from '../components/Readouts'
import { Magnetic, Reveal } from '../components/Fx'
import { HwTour } from '../components/HwTour'

const shortcuts: { id: Page; label: string; desc: string; icon: typeof User }[] = [
  { id: 'user', label: 'User', desc: 'Discord account, session & history', icon: User },
  { id: 'tweaks', label: 'Tweaks', desc: 'Mouse, keyboard & performance', icon: SlidersHorizontal },
  { id: 'crosshair', label: 'Crosshair', desc: 'External click-through overlay', icon: Crosshair },
  { id: 'display', label: 'Display', desc: 'Live color calibration', icon: Monitor },
  { id: 'wallpapers', label: 'Wallpapers', desc: 'Windows desktop wallpapers', icon: ImageIcon },
  { id: 'settings', label: 'Settings', desc: 'Background & preferences', icon: Settings }
]

export function Home() {
  const { crosshairActive, activeTweaks, startedAt, go } = useApp()
  const uptime = useUptime(startedAt)
  const t = useT()
  const sys = useSysInfo(5000)
  const paused = useApp((s) => s.performanceMode && !s.windowActive)
  return (
    <div className="space-y-5">
      <section className="relative flex min-h-[62vh] flex-col justify-end pb-6">
        <div className="label mb-4 flex items-center gap-3 text-fg-3"><span className="h-px w-10 bg-fg-3" /> MISERY · V1.1 · Valorant build</div>
        <h1 className="font-display text-[88px] font-bold uppercase leading-[0.86] tracking-[-0.035em]">
          <Reveal text="Cada frame" /><br />
          <Reveal text="é seu." delay={0.25} className="bg-gradient-to-r from-white via-zinc-300 to-[#ff2a3d] bg-clip-text text-transparent" />
        </h1>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} className="mt-6 flex items-end justify-between gap-8">
          <p className="max-w-md text-[15px] leading-relaxed text-fg-2">{t('Input, crosshair, and display calibration in one place.')}</p>
          <Magnetic>
            <button data-hover onClick={() => go('aggressive')} className="group flex items-center gap-3 rounded-full border border-[#ff2a3d]/60 bg-[#ff2a3d]/10 py-3 pl-6 pr-3 text-[12px] font-semibold uppercase tracking-[0.2em] text-white shadow-[0_0_40px_-8px_#ff2a3d] transition-colors hover:bg-[#ff2a3d]/25">
              Modo Agressivo <span className="grid h-8 w-8 place-items-center rounded-full bg-[#ff2a3d] text-ob-0 transition-transform group-hover:rotate-45"><ArrowUpRight size={15} /></span>
            </button>
          </Magnetic>
        </motion.div>
      </section>
      <HwTour paused={paused} />
      <HudCard className="p-7">
        <div className="flex items-start justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <img src="./cross.png" alt="" className="h-14 w-14 object-contain drop-shadow-[0_0_14px_rgba(255,255,255,0.25)]" />
              <img src="./logo.png" alt="MISERY" className="h-12 object-contain" />
              <span className="num rounded border border-line px-2 py-0.5 text-[10px] text-fg-2">V1.0.0</span>
            </div>
            <p className="max-w-md text-sm text-fg-2">{t('Input, crosshair, and display calibration in one place.')}</p>
          </div>
        </div>
        <div className="mt-7 grid grid-cols-5 gap-px overflow-hidden rounded border border-line bg-line">
          <Stat label={t('External Crosshair')}>
            <span className="flex items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${crosshairActive ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-fg-3'}`} />
              {t(crosshairActive ? 'Active' : 'Off')}
            </span>
          </Stat>
          <Stat label={t('Active Tweaks')}><Counter value={activeTweaks.length} /></Stat>
          <Stat label={t('Uptime')}><span className="num">{uptime}</span></Stat>
          <Stat label={t('Timer Resolution')}>
            <span className="num flex items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${sys && sys.timerMs <= 0.6 ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-fg-3'}`} />
              {sys ? `${sys.timerMs.toFixed(2)} ms` : '—'}
            </span>
          </Stat>
          <Stat label={t('Power Plan')}><span className="block truncate text-sm">{sys?.plan || '—'}</span></Stat>
        </div>
      </HudCard>

      <HudCard title={t('Shortcuts')}>
        <div className="grid grid-cols-2 gap-3">
          {shortcuts.map(({ id, label, desc, icon: Icon }) => (
            <motion.button
              key={id}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => go(id)}
              className="group/s flex items-center gap-4 rounded border border-line bg-ob-2/60 p-4 text-left transition-colors hover:border-white/20"
            >
              <span className="grid h-9 w-9 place-items-center rounded border border-line text-fg-2 group-hover/s:text-fg"><Icon size={16} /></span>
              <span className="flex-1">
                <span className="block text-[13px] font-semibold uppercase tracking-[0.14em]">{t(label)}</span>
                <span className="block text-xs text-fg-3">{t(desc)}</span>
              </span>
              <ArrowUpRight size={14} className="text-fg-3 transition-colors group-hover/s:text-fg" />
            </motion.button>
          ))}
        </div>
      </HudCard>
    </div>
  )
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 bg-ob-1 px-5 py-4">
      <div className="label mb-2 text-[10px] text-fg-3">{label}</div>
      <div className="text-xl font-semibold">{children}</div>
    </div>
  )
}
