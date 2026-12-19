/** Aggressive Mode: one-way, no-backup tweaks for a Valorant-only PC. Texts are pt-BR (the app default). */
export type AggGroup = 'off' | 'on' | 'clean'

export interface AggStep {
  id: string
  group: AggGroup
  title: string
  desc: string
  reboot?: boolean
  /** Not checked by default (small or hardware-dependent gain). */
  optional?: boolean
}

export const AGG_STEPS: AggStep[] = [
  { id: 'wu', group: 'off', title: 'Windows Update', desc: 'wuauserv, UsoSvc, WaaSMedicSvc desativados + política NoAutoUpdate. Religue na própria página quando o Vanguard pedir.' },
  { id: 'defender', group: 'off', title: 'Defender + SmartScreen', desc: 'Política de grupo e registro (DisableAntiSpyware, tempo real, SmartScreen). Exige Proteção contra Adulteração DESLIGADA.', reboot: true },
  { id: 'vbs', group: 'off', title: 'VBS / Integridade de Memória / Hyper-V', desc: 'Desliga virtualização baseada em segurança, HVCI e o hipervisor. Ganho real em Zen 1 (5–10% em CPU-bound).', reboot: true },
  { id: 'mitigations', group: 'off', title: 'Mitigações Spectre/Meltdown', desc: 'FeatureSettingsOverride = 3. Zen 1 não sofre Meltdown; ganho medido ~2–5% em syscalls. Vanguard não exige.', reboot: true },
  { id: 'telemetry', group: 'off', title: 'Telemetria', desc: 'AllowTelemetry = 0, DiagTrack e dmwappushservice desativados.' },
  { id: 'search', group: 'off', title: 'Cortana, pesquisa e indexação', desc: 'WSearch desativado, pesquisa na web e Cortana bloqueadas por política.' },
  { id: 'sysmain', group: 'off', title: 'SysMain (Superfetch)', desc: 'Para de pré-carregar apps em RAM e de gravar no SSD em segundo plano.' },
  { id: 'gamebar', group: 'off', title: 'Xbox Game Bar e Game DVR', desc: 'Captura em segundo plano desligada; serviços Xbox Live desativados (controle Xbox continua funcionando).' },
  { id: 'notifications', group: 'off', title: 'Notificações', desc: 'Toasts e Central de Ações sem popups durante a partida.' },
  { id: 'bgapps', group: 'off', title: 'Apps em segundo plano', desc: 'Apps da Store não rodam mais escondidos.' },
  { id: 'onedrive', group: 'off', title: 'OneDrive', desc: 'Desinstalado e bloqueado por política.' },
  { id: 'edge', group: 'off', title: 'Edge em segundo plano', desc: 'Startup Boost e modo de segundo plano desligados.' },
  { id: 'services', group: 'off', title: 'Serviços que não jogam', desc: 'Impressão, Fax, Mapas, Relatório de Erros, Registro Remoto, Demo, Geolocalização. Bluetooth só se não houver adaptador.' },
  { id: 'visual', group: 'off', title: 'Efeitos visuais e transparência', desc: 'Windows em "melhor desempenho", sem transparência nem animações.' },
  { id: 'hibernate', group: 'off', title: 'Hibernação e Inicialização Rápida', desc: 'powercfg /h off: libera GBs no SSD e garante boot limpo.' },
  { id: 'tasks', group: 'off', title: 'Tarefas agendadas', desc: 'Manutenção, diagnóstico, CEIP, Feedback, WinSAT e relatório de erros.' },
  { id: 'startup', group: 'off', title: 'Apps de inicialização', desc: 'Desativa tudo que não for Riot, Vanguard, NVIDIA ou áudio (dá pra religar no Gerenciador de Tarefas).' },
  { id: 'power', group: 'on', title: 'Ultimate Performance', desc: 'Plano Desempenho Máximo, processador mínimo 100%, core parking desligado.' },
  { id: 'gamemode', group: 'on', title: 'Game Mode', desc: 'Modo de Jogo ligado.' },
  { id: 'hags', group: 'on', title: 'HAGS', desc: 'Na GTX 1650 o ganho é quase nulo (±1%). Opcional.', reboot: true, optional: true },
  { id: 'ifeo', group: 'on', title: 'Prioridade alta no Valorant', desc: 'Image File Execution Options: VALORANT-Win64-Shipping.exe sempre em High.' },
  { id: 'nvidia', group: 'on', title: 'Perfil NVIDIA Valorant', desc: 'Baixa latência Ultra, máximo desempenho, filtragem em alto desempenho, V-Sync off, threaded on (via NVIDIA Profile Inspector).' },
  { id: 'clean', group: 'clean', title: 'Temp e cache de shader', desc: '%TEMP%, Windows\\Temp, DXCache/GLCache da NVIDIA e D3DSCache.' }
]

/** Left out on purpose: no measurable gain on this hardware. */
export const AGG_REJECTED: { title: string; why: string }[] = [
  { title: 'Nagle / TCPAckFrequency / tweaks de rede', why: 'Valorant usa UDP; Nagle só afeta TCP. Placebo.' },
  { title: 'Timer resolution 0,5 ms', why: 'No Win11 o timer é por processo e o jogo já pede o seu. Sem ganho mensurável.' },
  { title: 'Win32PrioritySeparation "mágico"', why: 'Valores fora do padrão não têm prova de ganho; já coberto pelo Game Mode + IFEO.' },
  { title: 'Desativar HPET / bcdedit useplatformclock', why: 'Em Zen 1 piora ou não muda; resultados contraditórios.' },
  { title: 'TPM, Secure Boot, vgc/vgk, áudio, rede, driver de vídeo', why: 'Intocados: sem eles o Valorant não abre ou fica sem som/internet.' }
]

export interface Diag {
  valorant: { path: string | null; drive: string | null; ssd: boolean | null }
  riot: { path: string | null; drive: string | null; ssd: boolean | null }
  ssdFreeGB: number | null
  ssdTotalGB: number | null
  ram: { sticks: number; totalGB: number; dual: boolean; speed: number; rated: number; xmpOff: boolean; ceiling: number; modules: { slot: string; gb: number; speed: number; rated: number; part: string }[] }
  gpu: { name: string; driver: string | null }
  cpu: { name: string; cores: number; threads: number }
  tpm: boolean | null
  secureBoot: boolean | null
  tamper: boolean | null
  elevated: boolean
}

export interface Metrics { processes: number; services: number; ramUsedMB: number; startup: number; tasks: number }

export type AggEvent =
  | { type: 'step'; id: string; status: 'run' | 'ok' | 'skip' | 'fail'; msg?: string }
  | { type: 'diag'; data: Diag }
  | { type: 'metrics'; phase: 'before' | 'after'; data: Metrics }
  | { type: 'done' }
  | { type: 'error'; msg: string }
