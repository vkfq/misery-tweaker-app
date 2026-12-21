import { execFile, spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import lib from './aggressive.ps1?raw'
import cleanLib from './clean.ps1?raw'
import type { AggEvent } from '../shared/aggressive'
import type { CleanEvent, CleanMode } from '../shared/clean'

const run = promisify(execFile)
const q = (s: string) => `'${s.replace(/'/g, "''")}'`
let elevated: boolean | null = null
let busy = false

async function isElevated(): Promise<boolean> {
  if (elevated !== null) return elevated
  try { await run('net', ['session'], { windowsHide: true }); elevated = true } catch { elevated = false }
  return elevated
}

export type AggMode = 'diag' | 'metrics' | 'apply' | 'dry' | 'wu-on' | 'wu-off'

export function runAggressive(mode: AggMode, steps: string[], game: string, onEvent: (e: AggEvent) => void): Promise<void> {
  return runElevated(lib, `$Mode = ${q(mode)}\r\n$Steps = @(${steps.map(q).join(',')})\r\n$Game = ${q(game === 'roblox' ? 'roblox' : 'valorant')}\r\n`, onEvent)
}

export function runClean(mode: CleanMode, ids: string[], onEvent: (e: CleanEvent) => void): Promise<void> {
  const env = (k: string) => { const v = process.env[k]; if (!v) throw new Error(`${k} não definido`); return q(v) }
  return runElevated(cleanLib, `$Mode = ${q(mode)}\r\n$Ids = @(${ids.map(q).join(',')})\r\n$UserHome = ${env('USERPROFILE')}\r\n$Local = ${env('LOCALAPPDATA')}\r\n$Roaming = ${env('APPDATA')}\r\n`, onEvent, mode === 'clean')
}

/** Runs a script elevated and streams its JSON-lines log to `onEvent` while it works. */
async function runElevated<E extends { type: string }>(body: string, vars: string, onEvent: (e: E | { type: 'done' }) => void, needsAdmin = true): Promise<void> {
  if (busy) throw new Error('Já existe uma operação em andamento')
  busy = true
  // Not under %TEMP%: the clean step empties it while this script runs.
  const base = join(process.env.LOCALAPPDATA ?? tmpdir(), 'MISERY', 'run')
  mkdirSync(base, { recursive: true })
  const dir = mkdtempSync(join(base, 'agg-'))
  const log = join(dir, 'log.jsonl')
  const script = join(dir, 'agg.ps1')
  writeFileSync(log, '')
  const header = `${vars}$Log = ${q(log)}\r\n`
  writeFileSync(script, '\ufeff' + header + body)

  let offset = 0
  let pending = ''
  let finished = false
  const pump = () => {
    if (!existsSync(log)) return
    const buf = readFileSync(log)
    if (buf.length <= offset) return
    pending += buf.subarray(offset).toString('utf8').replace(/\ufeff/g, '')
    offset = buf.length
    const lines = pending.split(/\r?\n/)
    pending = lines.pop() ?? ''
    for (const l of lines) {
      if (!l.trim()) continue
      try {
        const e = JSON.parse(l) as E
        if (e.type === 'done') finished = true
        onEvent(e)
      } catch { /* partial line */ }
    }
  }
  const timer = setInterval(pump, 200)
  try {
    const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', script]
    if (!needsAdmin || await isElevated()) {
      await new Promise<void>((res, rej) => {
        const p = spawn('powershell.exe', args, { windowsHide: true, stdio: 'ignore' })
        p.on('exit', () => res())
        p.on('error', rej)
      })
    } else {
      const inner = args.map((a) => (a.includes(' ') ? `"${a}"` : a)).join(' ')
      try {
        await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Start-Process -FilePath powershell.exe -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList ${q(inner)}`], { windowsHide: true })
      } catch {
        throw new Error('Permissão de administrador negada')
      }
    }
    pump()
    if (pending.trim()) { pending += '\n'; pump() }
    if (!finished) onEvent({ type: 'done' })
  } finally {
    clearInterval(timer)
    busy = false
    rmSync(dir, { recursive: true, force: true })
  }
}
