import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Check, ChevronRight, Cpu, HardDrive, Loader2, MemoryStick, MonitorCog, Power, RefreshCw, ShieldOff, X, Minus } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AGG_REJECTED, AGG_STEPS, GAMES, type AggGame, type AggEvent, type Diag, type Metrics } from '../../../shared/aggressive'
import { HudCard, cardIn } from '../components/HudCard'
import { blip, CountUp, Magnetic, Reveal, Tilt } from '../components/Fx'
import { bus, STEP_PART } from '../gl/bus'
import { useApp } from '../state'

type Status = 'idle' | 'run' | 'ok' | 'skip' | 'fail'
type Phase = 'select' | 'running' | 'done'
type Tone = 'good' | 'warn' | 'bad'
const PHASE = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { staggerChildren: 0.06 } } }
const TONE: Record<Tone, string> = { good: '#34d399', warn: '#fbbf24', bad: '#ff2a3d' }

// ---------------- diagnostics ----------------
function evaluate(d: Diag) {
  const warnings: { tone: Tone; text: string }[] = []
  const mixed = new Set(d.ram.modules.map((m) => m.gb)).size > 1
  if (d.valorant.path && d.valorant.ssd === false) warnings.push({ tone: 'bad', text: 'Valorant está no HD. Mova para o SSD: carregamento e stutter pioram muito no HD.' })
  if (!d.valorant.path) warnings.push({ tone: 'warn', text: 'Valorant não encontrado. Confira se está instalado no SSD.' })
  if (d.riot.path && d.riot.ssd === false) warnings.push({ tone: 'warn', text: 'Riot Client está no HD. Reinstale no SSD.' })
  if (d.ssdFreeGB !== null && d.ssdFreeGB < 15) warnings.push({ tone: 'bad', text: `SSD com só ${d.ssdFreeGB} GB livres. Deixe pelo menos 15–20 GB para patches e cache de shader.` })
  if (d.ram.xmpOff) warnings.push({ tone: 'warn', text: `RAM a ${d.ram.speed} MHz, mas seus pentes suportam ${d.ram.ceiling} MHz. Ative XMP/DOCP na BIOS.` })
  if (mixed) warnings.push({ tone: 'warn', text: `Pentes de tamanhos diferentes (${d.ram.modules.map((m) => m.gb + ' GB').join(' + ')}): só parte da RAM roda em dual channel (modo flex), e a velocidade fica presa no pente mais lento. Para Ryzen 1ª geração, 2×8 GB iguais rendem mais que 16+8.` })
  if (!d.ram.dual) warnings.push({ tone: 'bad', text: 'RAM em single channel. No Ryzen isso custa até 20–30% de FPS. Use 2 pentes nos slots A2/B2.' })
  if (d.tamper) warnings.push({ tone: 'bad', text: 'Proteção contra Adulteração LIGADA: o Defender não vai desligar. Segurança do Windows → Proteção contra vírus e ameaças → Gerenciar configurações → desligar.' })
  if (d.elevated && d.tpm === false) warnings.push({ tone: 'bad', text: 'TPM 2.0 desligado: o Vanguard no Windows 11 exige. Ative fTPM na BIOS.' })
  if (d.elevated && d.secureBoot === false) warnings.push({ tone: 'warn', text: 'Secure Boot desligado. O Vanguard pode recusar (VAN 9003). Ative na BIOS.' })

  const ramTone: Tone = !d.ram.dual ? 'bad' : d.ram.xmpOff || mixed ? 'warn' : 'good'
  const ssdTone: Tone = d.valorant.ssd === false || (d.ssdFreeGB ?? 99) < 10 ? 'bad' : (d.ssdFreeGB ?? 99) < 20 ? 'warn' : 'good'
  const gauges = [
    { id: 'cpu', icon: Cpu, label: 'CPU', value: `${d.cpu.cores}C/${d.cpu.threads}T`, sub: d.cpu.name.replace(/(Six-Core|Processor|AMD)/g, '').trim(), fill: 0.78, tone: 'good' as Tone },
    { id: 'ram', icon: MemoryStick, label: 'RAM', value: `${d.ram.speed}`, unit: 'MHz', sub: `${d.ram.totalGB} GB · ${d.ram.sticks} pentes · ${d.ram.dual ? 'dual' : 'single'}`, fill: Math.min(1, d.ram.speed / 3200), tone: ramTone },
    { id: 'gpu', icon: MonitorCog, label: 'GPU', value: d.gpu.driver ?? '—', sub: d.gpu.name.replace('NVIDIA GeForce ', ''), fill: 0.66, tone: d.gpu.driver ? ('good' as Tone) : ('warn' as Tone) },
    { id: 'ssd', icon: HardDrive, label: 'SSD', value: d.ssdFreeGB !== null ? `${Math.round(d.ssdFreeGB)}` : '—', unit: 'GB livres', sub: `Valorant em ${d.valorant.drive ?? '?'} ${d.valorant.ssd ? '(SSD)' : d.valorant.ssd === false ? '(HD)' : ''}`, fill: d.ssdTotalGB && d.ssdFreeGB !== null ? d.ssdFreeGB / d.ssdTotalGB : 0, tone: ssdTone }
  ]
  return { warnings, gauges, mixed }
}

function Gauge({ g, i }: { g: ReturnType<typeof evaluate>['gauges'][number]; i: number }) {
  const R = 46, C = 2 * Math.PI * R * 0.75
  const Icon = g.icon
  return (
    <Tilt max={10} className="h-full">
      <div className="relative h-full overflow-hidden rounded-lg border border-line bg-ob-1/70 p-4 backdrop-blur-md" style={{ transform: 'translateZ(0)' }}>
        <div className="absolute inset-0 opacity-40" style={{ background: `radial-gradient(circle at 50% 30%, ${TONE[g.tone]}22, transparent 60%)` }} />
        <div className="relative flex items-center justify-between">
          <span className="label flex items-center gap-2"><Icon size={13} /> {g.label}</span>
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: TONE[g.tone], boxShadow: `0 0 10px ${TONE[g.tone]}` }} />
        </div>
        <div className="relative mx-auto mt-2 h-[120px] w-[120px]" style={{ transform: 'translateZ(30px)' }}>
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-[225deg]">
            <circle cx="60" cy="60" r={R} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="6" strokeDasharray={`${C} 999`} strokeLinecap="round" />
            {Array.from({ length: 28 }, (_, k) => {
              const a = (k / 27) * 270 * (Math.PI / 180)
              return <line key={k} x1={60 + Math.cos(a) * 54} y1={60 + Math.sin(a) * 54} x2={60 + Math.cos(a) * 57} y2={60 + Math.sin(a) * 57} stroke="rgba(255,255,255,.18)" strokeWidth="1" />
            })}
            <motion.circle
              cx="60" cy="60" r={R} fill="none" stroke={TONE[g.tone]} strokeWidth="6" strokeLinecap="round"
              strokeDasharray={`${C} 999`}
              initial={{ strokeDashoffset: C }}
              animate={{ strokeDashoffset: C * (1 - g.fill) }}
              transition={{ delay: 0.3 + i * 0.12, duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
              style={{ filter: `drop-shadow(0 0 6px ${TONE[g.tone]})` }}
            />
          </svg>
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <div className="num text-xl font-semibold tracking-tight">{g.value}</div>
              {g.unit && <div className="text-[9px] uppercase tracking-[0.2em] text-fg-3">{g.unit}</div>}
            </div>
          </div>
        </div>
        <div className="relative mt-1 truncate text-center text-[11px] text-fg-2">{g.sub}</div>
      </div>
    </Tilt>
  )
}

// ---------------- hold-to-arm button ----------------
function HoldButton({ onFire, disabled }: { onFire: () => void; disabled: boolean }) {
  const [p, setP] = useState(0)
  const holding = useRef(false)
  const raf = useRef(0)
  const HOLD = 1800
  const start = () => {
    if (disabled) return
    holding.current = true
    bus.mode = 'charge'
    const t0 = performance.now()
    let lastTick = 0
    const step = (now: number) => {
      if (!holding.current) return
      const k = Math.min(1, (now - t0) / HOLD)
      setP(k)
      bus.charge = k
      if (now - lastTick > 70) { blip('charge', k); lastTick = now }
      if (k >= 1) { holding.current = false; blip('boom'); bus.pulse = 1; setP(0); onFire(); return }
      raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
  }
  const cancel = () => {
    if (!holding.current) return
    holding.current = false
    cancelAnimationFrame(raf.current)
    bus.mode = 'idle'
    bus.charge = 0
    setP(0)
  }
  useEffect(() => () => { cancelAnimationFrame(raf.current); bus.charge = 0 }, [])
  const S = 240, R = 108, C = 2 * Math.PI * R
  const shake = p > 0.55 ? (p - 0.55) * 5 : 0
  return (
    <Magnetic strength={0.12}>
      <motion.button
        data-hover
        disabled={disabled}
        onPointerDown={start}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        animate={{ x: shake ? [0, -shake, shake, 0] : 0, scale: 1 - p * 0.04 }}
        transition={shake ? { repeat: Infinity, duration: 0.09 } : { type: 'spring', stiffness: 300, damping: 20 }}
        className="group relative grid place-items-center rounded-full disabled:opacity-40"
        style={{ width: S, height: S }}
      >
        {/* aura */}
        <div className="absolute inset-[-30px] rounded-full opacity-70 blur-2xl transition-opacity" style={{ background: `radial-gradient(circle, rgba(255,42,61,${0.18 + p * 0.55}), transparent 65%)` }} />
        <div className="absolute inset-0 rounded-full border border-[#ff2a3d]/30 [animation:agg-spin_14s_linear_infinite]" style={{ borderStyle: 'dashed' }} />
        <svg width={S} height={S} className="absolute -rotate-90">
          <circle cx={S / 2} cy={S / 2} r={R} fill="none" stroke="rgba(255,255,255,.06)" strokeWidth="3" />
          <circle cx={S / 2} cy={S / 2} r={R} fill="none" stroke="#ff2a3d" strokeWidth="3" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - p)} style={{ filter: 'drop-shadow(0 0 10px #ff2a3d)' }} />
        </svg>
        <div className="relative grid h-[180px] w-[180px] place-items-center rounded-full border border-white/10 bg-[radial-gradient(circle_at_50%_35%,#2a0d12,#0b0b0d_70%)] shadow-[inset_0_2px_30px_rgba(255,42,61,.25),0_20px_60px_-10px_rgba(255,42,61,.45)]">
          <div className="text-center">
            <Power size={30} className="mx-auto mb-2 text-[#ff2a3d] drop-shadow-[0_0_10px_#ff2a3d]" />
            <div className="font-display text-[13px] font-bold uppercase tracking-[0.32em]">{p > 0 ? `${Math.round(p * 100)}%` : 'Segure'}</div>
            <div className="mt-1 text-[9px] uppercase tracking-[0.24em] text-fg-3">{p > 0 ? 'não solte' : 'para ativar'}</div>
          </div>
        </div>
      </motion.button>
    </Magnetic>
  )
}

// ---------------- page ----------------
export function Aggressive() {
  const toast = useApp((s) => s.toast)
  const log = useApp((s) => s.log)
  const [diag, setDiag] = useState<Diag | null>(null)
  const [diagBusy, setDiagBusy] = useState(false)
  const [sel, setSel] = useState<Set<string>>(() => new Set(AGG_STEPS.filter((s) => !s.optional).map((s) => s.id)))
  const [phase, setPhase] = useState<Phase>('select')
  const [status, setStatus] = useState<Record<string, { s: Status; msg?: string }>>({})
  const [before, setBefore] = useState<Metrics | null>(null)
  const [after, setAfter] = useState<Metrics | null>(null)
  const [wuBusy, setWuBusy] = useState(false)
  const [game, setGame] = useState<AggGame>(() => (localStorage.getItem('misery.game') as AggGame) || 'valorant')
  const pickGame = (g: AggGame) => { setGame(g); localStorage.setItem('misery.game', g); blip('tick') }

  useEffect(() => window.misery.agg.onEvent((e: AggEvent) => {
    if (e.type === 'diag') setDiag(e.data)
    else if (e.type === 'metrics') (e.phase === 'before' ? setBefore : setAfter)(e.data)
    else if (e.type === 'step') {
      setStatus((s) => ({ ...s, [e.id]: { s: e.status, msg: e.msg } }))
      if (e.status !== 'run') {
        const part = STEP_PART[e.id]
        if (part && e.status === 'ok') { bus.lit[part] = 1; bus.pulse = 1 }
        blip(e.status === 'fail' ? 'fail' : 'ok')
      }
    } else if (e.type === 'error') toast(e.msg)
  }), [toast])

  const runDiag = async () => {
    setDiagBusy(true)
    try { await window.misery.agg.run('diag') } catch (e) { toast((e as Error).message) }
    setDiagBusy(false)
  }
  useEffect(() => { runDiag() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { bus.mode = 'idle'; bus.charge = 0 }, [])

  const ev = useMemo(() => (diag ? evaluate(diag) : null), [diag])
  const steps = AGG_STEPS.filter((s) => sel.has(s.id))
  const needsReboot = steps.some((s) => s.reboot)

  const fire = async () => {
    setPhase('running')
    bus.mode = 'apply'
    setStatus(Object.fromEntries(steps.map((s) => [s.id, { s: 'idle' as Status }])))
    log('TWEAKS', `Modo Agressivo: ${steps.length} ajustes`)
    try {
      // localStorage misery.dry=1 runs a no-op simulation (UI testing)
      await window.misery.agg.run(localStorage.getItem('misery.dry') === '1' ? 'dry' : 'apply', steps.map((s) => s.id), game)
      bus.mode = 'done'
      setPhase('done')
    } catch (e) {
      toast((e as Error).message)
      bus.mode = 'idle'
      setPhase('select')
    }
    bus.charge = 0
  }

  const wu = async (on: boolean) => {
    setWuBusy(true)
    try { await window.misery.agg.run(on ? 'wu-on' : 'wu-off'); toast(on ? 'Windows Update religado' : 'Windows Update desligado'); log('SYSTEM', on ? 'Windows Update ligado' : 'Windows Update desligado') }
    catch (e) { toast((e as Error).message) }
    setWuBusy(false)
  }

  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const counts = useMemo(() => {
    const v = Object.values(status)
    return { ok: v.filter((x) => x.s === 'ok').length, fail: v.filter((x) => x.s === 'fail').length, total: steps.length }
  }, [status, steps.length])

  return (
    <div className="space-y-6">
      {/* ---------- hero ---------- */}
      <motion.section variants={cardIn} className="relative pt-2">
        <div className="label mb-3 flex items-center gap-2 text-[#ff2a3d]"><span className="h-px w-8 bg-[#ff2a3d]" /> Protocolo 01 · Modo {GAMES[game].name}</div>
        <h1 className="font-display text-[64px] font-bold uppercase leading-[0.9] tracking-[-0.02em]">
          <Reveal text="Modo" /><br />
          <Reveal text="Agressivo" delay={0.15} className="bg-gradient-to-r from-white via-[#ffb3bb] to-[#ff2a3d] bg-clip-text text-transparent" />
        </h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="mt-4 max-w-xl text-[15px] leading-relaxed text-fg-2">
          Sem backup e sem volta pelo app. Desliga tudo do Windows que disputa CPU, RAM e disco com o jogo. Feito para um PC só de jogo.
        </motion.p>
        <div className="mt-6 inline-flex rounded-full border border-line bg-ob-1/70 p-1 backdrop-blur-md">
          {(Object.keys(GAMES) as AggGame[]).map((g) => (
            <button key={g} data-hover onClick={() => pickGame(g)} disabled={phase === 'running'}
              className={`relative rounded-full px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] transition-colors ${game === g ? 'text-white' : 'text-fg-3 hover:text-fg-2'}`}>
              {game === g && <motion.span layoutId="game-pill" className="absolute inset-0 rounded-full bg-[#ff2a3d]/20 ring-1 ring-[#ff2a3d]/60 shadow-[0_0_24px_-6px_#ff2a3d]" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}
              <span className="relative">Modo {GAMES[g].name}</span>
            </button>
          ))}
        </div>
      </motion.section>

      {/* ---------- diagnostics ---------- */}
      <HudCard title="Diagnóstico" right={
        <button onClick={runDiag} disabled={diagBusy} className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-fg-2 hover:text-fg disabled:opacity-40">
          <RefreshCw size={12} className={diagBusy ? 'animate-spin' : ''} /> Analisar
        </button>
      } className="p-5">
        {!ev ? (
          <div className="grid grid-cols-4 gap-3">{[0, 1, 2, 3].map((i) => <div key={i} className="h-[200px] animate-pulse rounded-lg border border-line bg-white/[0.02]" />)}</div>
        ) : (
          <>
            <div className="grid grid-cols-4 gap-3">{ev.gauges.map((g, i) => <Gauge key={g.id} g={g} i={i} />)}</div>
            <div className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded border border-line bg-line text-[11px]">
              {[
                ['TPM 2.0', diag!.tpm, 'Vanguard'], ['Secure Boot', diag!.secureBoot, 'Vanguard'], ['Adulteração', diag!.tamper === null ? null : !diag!.tamper, diag!.tamper ? 'ligada' : 'desligada']
              ].map(([k, v, h]) => (
                <div key={k as string} className="flex items-center justify-between bg-ob-1/80 px-3 py-2">
                  <span className="text-fg-2">{k as string}</span>
                  <span className="num flex items-center gap-1.5" style={{ color: v === null ? '#71717a' : v ? TONE.good : TONE.bad }}>
                    {v === null ? (diag!.elevated ? '—' : 'precisa admin') : v ? 'OK' : 'NÃO'} <span className="text-fg-3">· {h as string}</span>
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-2">
              {ev.warnings.map((w, i) => (
                <motion.div key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.06 }}
                  className="flex gap-3 rounded border px-3 py-2.5 text-[12.5px] leading-snug" style={{ borderColor: TONE[w.tone] + '44', background: TONE[w.tone] + '0d' }}>
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" style={{ color: TONE[w.tone] }} />
                  <span className="text-fg/90">{w.text}</span>
                </motion.div>
              ))}
              {ev.warnings.length === 0 && <div className="text-[12px] text-emerald-400">Nenhum problema de hardware encontrado.</div>}
            </div>
          </>
        )}
      </HudCard>

      <AnimatePresence mode="wait">
        {phase === 'select' && (
          <motion.div key="select" variants={PHASE} initial="hidden" animate="show" exit={{ opacity: 0, y: -12 }} className="space-y-6">
            {/* ---------- arm ---------- */}
            <section className="relative overflow-hidden rounded-xl border border-[#ff2a3d]/25 bg-[linear-gradient(160deg,rgba(255,42,61,.08),rgba(9,9,11,.6)_45%)] p-8 backdrop-blur-md">
              <div className="pointer-events-none absolute inset-0 [background:repeating-linear-gradient(-45deg,transparent_0_14px,rgba(255,42,61,.035)_14px_15px)]" />
              <div className="relative grid grid-cols-[1fr_auto] items-center gap-10">
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-[#ff2a3d]"><ShieldOff size={16} /><span className="label text-[#ff2a3d]">O que será desligado</span></div>
                  <p className="text-[14px] leading-relaxed text-fg-2">
                    <b className="text-fg">Defender, SmartScreen, Windows Update, VBS/Hyper-V</b> e as mitigações de Spectre: o PC fica <b className="text-fg">sem antivírus nem patches de segurança</b>.
                    Não use para banco, e-mail ou downloads. Para desfazer, só formatando (o Windows Update tem botão de religar).
                  </p>
                  <div className="flex flex-wrap gap-2 text-[10px] uppercase tracking-[0.16em]">
                    <span className="rounded border border-line px-2 py-1 text-fg-2"><b className="num text-fg">{steps.length}</b> ajustes</span>
                    {needsReboot && <span className="rounded border border-amber-400/40 px-2 py-1 text-amber-300">reinício necessário</span>}
                    <span className="rounded border border-emerald-400/30 px-2 py-1 text-emerald-300">vgc · vgk · TPM · áudio · rede intocados</span>
                  </div>
                  {diag?.tamper && <div className="rounded border border-[#ff2a3d]/50 bg-[#ff2a3d]/10 px-3 py-2 text-[12px] text-[#ffb3bb]">Desligue a Proteção contra Adulteração antes, ou o passo do Defender vai falhar.</div>}
                </div>
                <HoldButton onFire={fire} disabled={steps.length === 0 || diagBusy || wuBusy} />
              </div>
            </section>

            {/* ---------- step list ---------- */}
            {(['off', 'on', 'clean'] as const).map((grp) => (
              <HudCard key={grp} title={grp === 'off' ? 'Desligar' : grp === 'on' ? 'Ligar' : 'Limpar'} right={<span className="num text-[10px] text-fg-3">{AGG_STEPS.filter((s) => s.group === grp && sel.has(s.id)).length}/{AGG_STEPS.filter((s) => s.group === grp).length}</span>} className="p-5">
                <div className="grid grid-cols-2 gap-2">
                  {AGG_STEPS.filter((s) => s.group === grp).map((s) => {
                    const on = sel.has(s.id)
                    return (
                      <motion.button key={s.id} onClick={() => { toggle(s.id); blip('tick') }} whileTap={{ scale: 0.98 }}
                        className={`group relative flex gap-3 rounded-md border p-3 text-left transition-colors ${on ? 'border-white/15 bg-white/[0.035]' : 'border-line bg-transparent opacity-60 hover:opacity-100'}`}>
                        <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-sm border transition-colors ${on ? 'border-[#ff2a3d] bg-[#ff2a3d]' : 'border-fg-3'}`}>
                          {on && <Check size={11} strokeWidth={3} className="text-ob-0" />}
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-2 text-[13px] font-medium">{s.title}
                            {s.reboot && <span className="rounded bg-amber-400/15 px-1.5 text-[9px] uppercase tracking-wider text-amber-300">reinício</span>}
                            {s.optional && <span className="rounded bg-white/10 px-1.5 text-[9px] uppercase tracking-wider text-fg-2">opcional</span>}
                          </span>
                          <span className="mt-1 block text-[11.5px] leading-snug text-fg-3">{s.desc}</span>
                        </span>
                      </motion.button>
                    )
                  })}
                </div>
              </HudCard>
            ))}

            <HudCard title="Deixado de fora (placebo ou perigoso)" className="p-5">
              <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                {AGG_REJECTED.map((r) => (
                  <div key={r.title} className="flex gap-2.5 text-[12px]">
                    <X size={14} className="mt-0.5 shrink-0 text-fg-3" />
                    <div><div className="text-fg-2 line-through decoration-fg-3">{r.title}</div><div className="text-fg-3">{r.why}</div></div>
                  </div>
                ))}
              </div>
            </HudCard>
          </motion.div>
        )}

        {phase !== 'select' && (
          <motion.div key="run" variants={PHASE} initial="hidden" animate="show" className="space-y-6">
            <HudCard title={phase === 'running' ? 'Aplicando' : 'Concluído'} right={<span className="num text-[11px] text-fg-2">{counts.ok + counts.fail}/{counts.total}</span>} className="p-5">
              <div className="mb-4 h-1 overflow-hidden rounded bg-white/5">
                <motion.div className="h-full bg-[#ff2a3d] shadow-[0_0_12px_#ff2a3d]" animate={{ width: `${((counts.ok + counts.fail) / Math.max(1, counts.total)) * 100}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-1">
                {steps.map((s) => {
                  const st = status[s.id]?.s ?? 'idle'
                  return (
                    <motion.div key={s.id} layout className="flex items-start gap-3 border-b border-line/60 py-2">
                      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center">
                        {st === 'run' ? <Loader2 size={15} className="animate-spin text-[#ff2a3d]" />
                          : st === 'ok' ? <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="grid h-4 w-4 place-items-center rounded-full bg-emerald-400"><Check size={11} strokeWidth={3} className="text-ob-0" /></motion.span>
                          : st === 'fail' ? <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="grid h-4 w-4 place-items-center rounded-full bg-[#ff2a3d]"><X size={11} strokeWidth={3} className="text-ob-0" /></motion.span>
                          : st === 'skip' ? <Minus size={14} className="text-fg-3" />
                          : <span className="h-1.5 w-1.5 rounded-full bg-fg-3" />}
                      </span>
                      <span className="min-w-0">
                        <span className={`block text-[13px] ${st === 'idle' ? 'text-fg-3' : 'text-fg'}`}>{s.title}</span>
                        {status[s.id]?.msg && <span className={`block truncate text-[11px] ${st === 'fail' ? 'text-[#ff8a96]' : 'text-fg-3'}`} title={status[s.id]?.msg}>{status[s.id]?.msg}</span>}
                      </span>
                    </motion.div>
                  )
                })}
              </div>
            </HudCard>

            {phase === 'done' && before && after && <BeforeAfter before={before} after={after} reboot={needsReboot} xmp={!!diag?.ram.xmpOff} />}
            {phase === 'done' && <GameGuide game={game} />}
            {phase === 'done' && (
              <div className="flex justify-end">
                <button onClick={() => { setPhase('select'); bus.mode = 'idle' }} className="flex items-center gap-1 text-[11px] uppercase tracking-[0.18em] text-fg-2 hover:text-fg">Voltar <ChevronRight size={14} /></button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------- Windows Update switch ---------- */}
      <HudCard title="Windows Update" className="p-5">
        <div className="flex items-center justify-between gap-6">
          <p className="max-w-lg text-[12.5px] text-fg-2">O Vanguard às vezes exige uma atualização do Windows. Ligue, atualize em Configurações → Windows Update, e desligue de novo.</p>
          <div className="flex shrink-0 gap-2">
            <Magnetic><button disabled={wuBusy} onClick={() => wu(true)} className="rounded border border-emerald-400/40 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-300 hover:bg-emerald-400/10 disabled:opacity-40">Ligar</button></Magnetic>
            <Magnetic><button disabled={wuBusy} onClick={() => wu(false)} className="rounded border border-[#ff2a3d]/50 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#ff8a96] hover:bg-[#ff2a3d]/10 disabled:opacity-40">Desligar</button></Magnetic>
          </div>
        </div>
      </HudCard>
    </div>
  )
}

function BeforeAfter({ before, after, reboot, xmp }: { before: Metrics; after: Metrics; reboot: boolean; xmp: boolean }) {
  const rows: { k: keyof Metrics; label: string; unit?: string }[] = [
    { k: 'processes', label: 'Processos' },
    { k: 'services', label: 'Serviços rodando' },
    { k: 'ramUsedMB', label: 'RAM em uso', unit: ' MB' },
    { k: 'startup', label: 'Apps na inicialização' },
    { k: 'tasks', label: 'Tarefas agendadas ativas' }
  ]
  return (
    <HudCard title="Antes → Depois" className="p-6">
      <div className="grid grid-cols-5 gap-3">
        {rows.map((r, i) => {
          const d = after[r.k] - before[r.k]
          return (
            <motion.div key={r.k} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }} className="rounded-lg border border-line bg-ob-1/70 p-4">
              <div className="label text-[9px]">{r.label}</div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="num text-[13px] text-fg-3 line-through">{before[r.k].toLocaleString('pt-BR')}</span>
              </div>
              <CountUp from={before[r.k]} to={after[r.k]} suffix={r.unit} className="block text-3xl font-semibold tracking-tight" />
              <div className="num mt-1 text-[11px]" style={{ color: d < 0 ? TONE.good : d > 0 ? TONE.warn : '#71717a' }}>{d > 0 ? '+' : ''}{d.toLocaleString('pt-BR')}{r.unit ?? ''}</div>
            </motion.div>
          )
        })}
      </div>
      <div className="mt-4 space-y-2 text-[12.5px]">
        {reboot && <div className="rounded border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-amber-200"><b>Reinicie o PC.</b> VBS, Defender, mitigações e serviços só saem de vez no próximo boot, e a maior parte da queda nos números aparece depois disso.</div>}
        {xmp && <div className="rounded border border-[#ff2a3d]/40 bg-[#ff2a3d]/10 px-3 py-2 text-[#ffc2c8]"><b>BIOS:</b> ative XMP/DOCP (perfil 1). No Ryzen 1600 a velocidade da RAM dita o clock do Infinity Fabric: é o maior ganho de FPS que sobrou.</div>}
      </div>
    </HudCard>
  )
}

function GameGuide({ game }: { game: AggGame }) {
  const g = GAMES[game]
  return (
    <HudCard title={`${g.name} · R5 1600 + GTX 1650`} className="p-6">
      <div className="grid grid-cols-2 gap-x-8">
        {g.guide.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between border-b border-line/60 py-2 text-[12.5px]">
            <span className="text-fg-2">{k}</span><span className="font-medium">{v}</span>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[11.5px] text-fg-3">{g.note}</p>
    </HudCard>
  )
}
