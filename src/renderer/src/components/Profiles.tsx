import { AnimatePresence, motion } from 'framer-motion'
import { Gamepad2, Play, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { DisplayLook } from '../../../shared/display'
import type { GameProfile } from '../../../shared/profiles'
import { HudCard } from './HudCard'
import { Badge, Toggle } from './Toggle'
import { useApp } from '../state'
import { t as tr, useT } from '../i18n'
import { SPRING_MACRO, SPRING_MICRO } from '../motion'

/** Crosshair + Display Look bundles, auto-applied while their game's .exe runs and reverted on exit. */
export function Profiles({ look }: { look: DisplayLook }) {
  const t = useT()
  const { log, toast, undoable } = useApp()
  const [list, setList] = useState<GameProfile[]>([])
  const [auto, setAuto] = useState(true)
  const [active, setActive] = useState<string | null>(null)
  const [form, setForm] = useState<{ name: string; exe: string } | null>(null)

  useEffect(() => {
    window.misery.profiles.get().then((r) => { setList(r.list); setAuto(r.auto); setActive(r.active) })
    return window.misery.profiles.onActive(setActive)
  }, [])

  const create = async () => {
    if (!form) return
    const name = form.name.trim() || `${t('Profile')} ${list.length + 1}`
    let exe = form.exe.trim().toLowerCase()
    if (exe && !exe.endsWith('.exe')) exe += '.exe'
    const { state } = await window.misery.crosshair.get()
    const p: GameProfile = { id: crypto.randomUUID(), name, exe, crosshair: state, crosshairOn: useApp.getState().crosshairActive, look }
    setList(await window.misery.profiles.set([...list, p]))
    setForm(null)
    log('SYSTEM', `${tr('Profile saved')}: "${name}"`)
    toast(`${tr('Profile saved')}: "${name}"`)
  }

  const remove = (id: string) => {
    const prev = list
    const next = prev.filter((x) => x.id !== id)
    setList(next)
    undoable(`${tr('Deleted')}: "${prev.find((x) => x.id === id)?.name ?? ''}"`, tr('Undo'), () => window.misery.profiles.set(next), () => setList(prev))
  }

  const apply = async (p: GameProfile) => {
    await window.misery.profiles.apply(p)
    log('SYSTEM', `${tr('Profile applied')}: "${p.name}"`)
    toast(`${tr('Profile applied')}: "${p.name}"`)
  }

  return (
    <HudCard
      title={t('Game Profiles')}
      right={
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-3">{t('Auto-switch')}</span>
          <Toggle on={auto} onChange={async (v) => setAuto(await window.misery.profiles.auto(v))} />
          {form === null && (
            <button onClick={() => setForm({ name: '', exe: '' })} className="flex items-center gap-1.5 rounded border border-line bg-ob-2/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-2 transition-colors duration-100 hover:border-white/20 hover:text-fg">
              <Plus size={11} /> {t('New Profile')}
            </button>
          )}
        </div>
      }
    >
      <p className="mb-3 text-xs text-fg-3">{t('Saves the current crosshair and display look. With Auto-switch on, it applies when the game starts and restores your setup when it closes.')}</p>
      <AnimatePresence>
        {form && (
          <motion.form
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.08 } }}
            transition={SPRING_MICRO}
            onSubmit={(e) => { e.preventDefault(); create() }}
            className="mb-3 flex gap-2"
          >
            <input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setForm(null))} placeholder="CS2" maxLength={24} className="w-40 rounded border border-line bg-ob-2 px-2.5 py-1.5 text-xs text-fg outline-none placeholder:text-fg-3 focus:border-white/25" />
            <input value={form.exe} onChange={(e) => setForm({ ...form, exe: e.target.value })} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setForm(null))} placeholder={`cs2.exe (${t('optional')})`} maxLength={64} className="num flex-1 rounded border border-line bg-ob-2 px-2.5 py-1.5 text-xs text-fg outline-none placeholder:text-fg-3 focus:border-white/25" />
            <button type="submit" className="rounded border border-fg bg-fg px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-ob-0">{t('Save')}</button>
          </motion.form>
        )}
      </AnimatePresence>
      {list.length === 0 ? (
        <p className="text-xs text-fg-3">{t('No profiles yet.')}</p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {list.map((p) => (
            <motion.div key={p.id} layout transition={SPRING_MACRO} className={`group/p relative flex items-center gap-3 rounded border px-3 py-2 ${active === p.id ? 'border-fg/60 bg-white/[0.04]' : 'border-line'}`}>
              <Gamepad2 size={14} className={active === p.id ? 'text-emerald-400' : 'text-fg-3'} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold">{p.name}</div>
                <div className="num truncate text-[10px] text-fg-3">{p.exe || t('Manual only')}</div>
              </div>
              {active === p.id && <Badge on />}
              <button aria-label={`${t('Apply')} ${p.name}`} onClick={() => apply(p)} className="text-fg-3 transition-colors duration-100 hover:text-fg"><Play size={12} /></button>
              <button aria-label={`${t('Delete')} ${p.name}`} onClick={() => remove(p.id)} className="hidden text-fg-3 hover:text-red-400 group-hover/p:block"><Trash2 size={12} /></button>
            </motion.div>
          ))}
        </div>
      )}
    </HudCard>
  )
}
