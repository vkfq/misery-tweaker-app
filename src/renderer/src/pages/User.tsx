import { AnimatePresence, motion } from 'framer-motion'
import { Check, Copy, LogOut, RefreshCw, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { SPRING_MICRO } from '../motion'
import type { DiscordState } from '../../../shared/discord'
import { HudCard } from '../components/HudCard'
import { Counter, useUptime } from '../components/Counter'
import { useApp, type HistoryKind } from '../state'
import { t as tr, useT } from '../i18n'
import { DISCORD_INVITE, DiscordIcon } from '../components/Chrome'

const FILTERS: ('ALL' | HistoryKind)[] = ['ALL', 'TWEAKS', 'CROSSHAIR', 'DISPLAY', 'SYSTEM']
const KIND_DOT: Record<HistoryKind, string> = { TWEAKS: 'bg-emerald-400', CROSSHAIR: 'bg-cyan-300', DISPLAY: 'bg-amber-400', SYSTEM: 'bg-fg-3' }

const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(tr('locale'), { day: '2-digit', month: 'short', year: 'numeric' }) : '—')

export function User() {
  const { activeTweaks, startedAt, history, set, log, toast } = useApp()
  const uptime = useUptime(startedAt)
  const t = useT()
  const [d, setD] = useState<DiscordState | null>(null)
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('ALL')
  const [copied, setCopied] = useState(false)

  const load = async (fn: () => Promise<DiscordState>) => {
    setBusy(true)
    try {
      const s = await fn()
      setD(s)
      if (s.error) toast(tr(s.error))
      return s
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    load(() => window.misery.discord.state())
    return window.misery.discord.onRpc((v) => setD((cur) => (cur ? { ...cur, rpc: v } : cur)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const connect = async () => {
    const s = await load(() => window.misery.discord.login())
    if (s.profile) log('SYSTEM', `Discord connected as @${s.profile.username}`)
  }
  const logout = async () => {
    await load(() => window.misery.discord.logout())
    log('SYSTEM', 'Discord disconnected')
  }
  const copyId = async (id: string) => {
    await navigator.clipboard.writeText(id)
    setCopied(true)
    setTimeout(() => setCopied(false), 1400)
  }

  const p = d?.profile
  const shown = filter === 'ALL' ? history : history.filter((h) => h.kind === filter)

  return (
    <div className="space-y-5">
      <HudCard
        title={t('Discord Account')}
        right={
          (
            <div className="flex gap-2">
              <a href={DISCORD_INVITE} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded border border-[#5865F2]/50 bg-[#5865F2]/15 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#c3c8ff] transition-colors hover:bg-[#5865F2] hover:text-white">
                <DiscordIcon size={12} /> {t('Join Discord')}
              </a>
              {p && (<>
              <IconBtn label="Refresh" onClick={() => load(() => window.misery.discord.state())} disabled={busy}>
                <RefreshCw size={12} className={busy ? 'animate-spin' : ''} /> {t('Refresh')}
              </IconBtn>
              <IconBtn label="Logout" onClick={logout} disabled={busy}>
                <LogOut size={12} /> {t('Logout')}
              </IconBtn>
              </>)}
            </div>
          )
        }
      >
        {!d ? (
          <div className="h-24 animate-pulse rounded bg-white/[0.03]" />
        ) : p ? (
          <>
            <div className="flex items-center gap-5">
              <div className="relative">
                <img src={p.avatar} alt="" className="h-16 w-16 rounded-full border border-line" />
                <span
                  title={t(d.rpc ? 'Discord app running' : 'Discord app not detected')}
                  className={`absolute bottom-0 right-0 h-4 w-4 rounded-full border-[3px] border-ob-1 ${d.rpc ? 'bg-emerald-400' : 'bg-fg-3'}`}
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-display text-xl font-semibold">{p.displayName}</div>
                <div className="text-sm text-fg-2">@{p.username}</div>
                <button onClick={() => copyId(p.id)} className="num mt-1 flex items-center gap-1.5 text-[11px] text-fg-3 transition-colors hover:text-fg">
                  {p.id}
                  <span className="relative grid h-3 w-3 place-items-center">
                    <AnimatePresence initial={false} mode="popLayout">
                      <motion.span key={copied ? 'ok' : 'copy'} initial={{ scale: 0.3, opacity: 0, rotate: -30 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 0.3, opacity: 0 }} transition={SPRING_MICRO} className="absolute">
                        {copied ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                </button>
              </div>
              <span className={`flex items-center gap-1.5 rounded border border-line px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] ${d.rpc ? 'text-emerald-400' : 'text-fg-3'}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${d.rpc ? 'bg-emerald-400' : 'bg-fg-3'}`} /> {t(d.rpc ? 'Online' : 'Offline')}
              </span>
            </div>
            <div className="mt-6 grid grid-cols-4 gap-px overflow-hidden rounded border border-line bg-line">
              <Meta label={t('Member Since')} value={fmtDate(p.memberSince)} />
              <Meta label={t('Account Created')} value={fmtDate(p.createdAt)} />
              <Meta label={t('Role')} value={p.role ? t(p.role) : '—'} />
              <Meta
                label={t('Server')}
                value={p.server?.name ?? '—'}
                sub={p.server?.members != null ? `${p.server.members.toLocaleString()} ${t('members')}${p.server.online != null ? ` · ${p.server.online.toLocaleString()} ${t('online')}` : ''}` : undefined}
              />
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between gap-6">
            <div>
              <p className="text-sm text-fg-2">{t('Connect Discord to show your profile and server details here.')}</p>
              {!d.configured && (
                <p className="mt-1 text-xs text-amber-400/90">{t('Add DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET to .env, then rebuild.')}</p>
              )}
            </div>
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={connect}
              disabled={busy || !d.configured}
              className="flex shrink-0 items-center gap-2 rounded border border-[#5865F2] bg-[#5865F2] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-white transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {busy ? <RefreshCw size={12} className="animate-spin" /> : <DiscordMark />}
              {t(busy ? 'Waiting for browser…' : 'Connect Discord')}
            </motion.button>
          </div>
        )}
      </HudCard>

      <div className="grid grid-cols-[1fr_2fr] gap-5">
        <HudCard title={t('Session')}>
          <div className="space-y-5">
            <div>
              <div className="label text-[10px] text-fg-3">{t('Active Tweaks')}</div>
              <Counter value={activeTweaks.length} className="mt-1 block text-3xl font-semibold" />
            </div>
            <div>
              <div className="label text-[10px] text-fg-3">{t('Time Running')}</div>
              <div className="num mt-1 text-3xl font-semibold">{uptime}</div>
            </div>
          </div>
        </HudCard>

        <HudCard
          title={t('History')}
          right={
            <button
              onClick={() => {
                const prev = history
                set({ history: [] })
                useApp.getState().undoable(tr('History cleared'), tr('Undo'), () => window.misery.history.clear(), () => set({ history: [...useApp.getState().history, ...prev] }))
              }}
              disabled={!history.length}
              className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-3 transition-colors hover:text-red-400 disabled:opacity-30"
            >
              <Trash2 size={11} /> {t('Clear')}
            </button>
          }
        >
          <div className="mb-3 flex gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`relative rounded-full px-3 py-1 text-[10px] font-semibold tracking-[0.14em] transition-colors ${filter === f ? 'text-ob-0' : 'text-fg-3 hover:text-fg-2'}`}
              >
                {filter === f && <motion.span layoutId="hist-pill" className="absolute inset-0 rounded-full bg-fg" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}
                <span className="relative">{t(f)}</span>
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <p className="py-6 text-center text-xs text-fg-3">{t('Nothing logged yet.')}</p>
          ) : (
            <HistoryList items={shown} locale={t('locale')} />
          )}
        </HudCard>
      </div>
    </div>
  )
}

const ROW = 33
/** Virtualized log: only visible rows mount, so 1000 entries scroll at full frame rate. */
function HistoryList({ items, locale }: { items: { id: number; t: number; kind: HistoryKind; msg: string }[]; locale: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const v = useVirtualizer({ count: items.length, getScrollElement: () => ref.current, estimateSize: () => ROW, overscan: 8 })
  const fmt = new Intl.DateTimeFormat(locale, { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
  return (
    <div ref={ref} data-lenis-prevent className="max-h-72 overflow-y-auto pr-1">
      <div className="relative" style={{ height: v.getTotalSize() }}>
        {v.getVirtualItems().map((r) => {
          const h = items[r.index]
          return (
            <div key={h.id} className="absolute inset-x-0 top-0 flex items-center gap-3 border-b border-line" style={{ height: ROW, transform: `translateY(${r.start}px)` }}>
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${KIND_DOT[h.kind]}`} />
              <span className="flex-1 truncate text-xs">{h.msg}</span>
              <span className="num shrink-0 text-[10px] text-fg-3">{fmt.format(h.t)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Meta({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="min-w-0 bg-ob-1 px-4 py-3">
      <div className="label text-[9px] text-fg-3">{label}</div>
      <div className="mt-1 truncate text-sm font-semibold">{value}</div>
      {sub && <div className="num mt-0.5 truncate text-[10px] text-fg-3">{sub}</div>}
    </div>
  )
}

function IconBtn({ children, label, ...rest }: { children: React.ReactNode; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button aria-label={label} className="flex items-center gap-1.5 rounded border border-line bg-ob-2/70 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-2 transition-colors hover:border-white/20 hover:text-fg disabled:opacity-40" {...rest}>
      {children}
    </button>
  )
}

function DiscordMark() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.5 9.2-.3 13.8.1 18.3a19.9 19.9 0 0 0 6 3l1.3-2a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2a19.8 19.8 0 0 0 6-3c.5-5.2-.9-9.8-3.6-13.9ZM8 15.5c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.7 8 10.7s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z" />
    </svg>
  )
}
