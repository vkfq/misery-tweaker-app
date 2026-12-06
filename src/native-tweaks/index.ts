import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import lib from './tweaks.ps1?raw'
import { JsonStore } from '../main/store'
import { TWEAKS, type TweakId, type TweakResult } from './catalog'

export * from './catalog'

const run = promisify(execFile)
const PS = 'powershell.exe'
const PS_ARGS = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass']

type Backup = unknown
type Job = { id: TweakId; action: 'apply' | 'restore' | 'default' | 'status'; backup?: Backup }
type Raw = Record<string, { ok: boolean; data?: unknown; error?: string }>

let backups: JsonStore<Record<string, Backup>>
let elevated: boolean | null = null
let timerProc: ChildProcess | null = null

export function initTweaks(): void {
  backups = new JsonStore<Record<string, Backup>>('tweak-backups', {})
}

async function isElevated(): Promise<boolean> {
  if (elevated !== null) return elevated
  try {
    await run('net', ['session'], { windowsHide: true })
    elevated = true
  } catch {
    elevated = false
  }
  return elevated
}

const q = (s: string) => `'${s.replace(/'/g, "''")}'`

/** Runs a batch of jobs in one PowerShell process (elevated via a single UAC prompt if asked). */
async function runJobs(jobs: Job[], elevate: boolean): Promise<Raw> {
  if (!jobs.length) return {}
  const dir = mkdtempSync(join(tmpdir(), 'misery-'))
  const jobsFile = join(dir, 'jobs.json')
  const outFile = join(dir, 'out.json')
  const script = join(dir, 'run.ps1')
  try {
    writeFileSync(jobsFile, JSON.stringify(jobs))
    writeFileSync(script, `﻿$JobsFile = ${q(jobsFile)}\r\n$OutFile = ${q(outFile)}\r\n${lib}`)
    if (elevate && !(await isElevated())) {
      const inner = `-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "${script}"`
      try {
        await run(PS, [...PS_ARGS, '-Command', `Start-Process -FilePath powershell.exe -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList ${q(inner)}`], { windowsHide: true })
      } catch {
        throw new Error('Administrator permission was declined')
      }
    } else {
      await run(PS, [...PS_ARGS, '-File', script], { windowsHide: true, timeout: 120_000 })
    }
    return JSON.parse(readFileSync(outFile, 'utf8').replace(/^﻿/, '')) as Raw
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** Splits jobs so HKCU work runs as the real user and only admin work is elevated. */
async function runSplit(jobs: Job[]): Promise<Raw> {
  const meta = (id: TweakId) => TWEAKS.find((t) => t.id === id)!
  const user = jobs.filter((j) => !meta(j.id).admin)
  const admin = jobs.filter((j) => meta(j.id).admin)
  const out: Raw = { ...(await runJobs(user, false)) }
  try {
    Object.assign(out, await runJobs(admin, true))
  } catch (e) {
    for (const j of admin) out[j.id] = { ok: false, error: (e as Error).message }
  }
  return out
}

// ---------- timer resolution: lives in a helper process; killing it restores the default ----------
const TIMER_PS = `
Add-Type -TypeDefinition @"
using System.Runtime.InteropServices;
public static class MTimer { [DllImport("ntdll.dll")] public static extern int NtSetTimerResolution(uint d, bool s, out uint c); }
"@
$c = [uint32]0
$parent = ${'${PARENT}'}
while ($true) {
  [void][MTimer]::NtSetTimerResolution(5000, $true, [ref]$c)
  if (-not (Get-Process -Id $parent -ErrorAction SilentlyContinue)) { break }
  Start-Sleep -Seconds 5
}`

function startTimer(): void {
  if (timerProc) return
  const script = TIMER_PS.replace('${PARENT}', String(process.pid))
  const encoded = Buffer.from(script, 'utf16le').toString('base64')
  timerProc = spawn(PS, [...PS_ARGS, '-EncodedCommand', encoded], { windowsHide: true, stdio: 'ignore' })
  timerProc.on('exit', () => (timerProc = null))
}

export function stopTimer(): void {
  timerProc?.kill()
  timerProc = null
}

// ---------- public API ----------
export async function tweakStatus(): Promise<Record<string, boolean>> {
  const ids = TWEAKS.filter((t) => t.id !== 'timer').map((t) => t.id)
  const raw = await runJobs(ids.map((id) => ({ id, action: 'status', backup: backups.data[id] })), false)
  const out: Record<string, boolean> = { timer: !!timerProc }
  for (const id of ids) {
    const r = raw[id]
    // If Windows won't let us read it unelevated, trust our own backup record.
    out[id] = r?.ok ? !!r.data : id in backups.data
  }
  return out
}

/**
 * on=true: apply (backup first). on=false: restore from backup; if there is no backup
 * (tweak was already on before MISERY) and `force` is set, reset to Windows defaults.
 */
export async function setTweaks(ids: TweakId[], on: boolean, force = true): Promise<Record<string, TweakResult>> {
  const results: Record<string, TweakResult> = {}
  if (ids.includes('timer')) {
    on ? startTimer() : stopTimer()
    results.timer = { ok: true }
  }
  const rest = ids.filter((id) => id !== 'timer')
  const jobs: Job[] = on
    ? rest.map((id) => ({ id, action: 'apply' }))
    : rest.flatMap((id): Job[] =>
        id in backups.data ? [{ id, action: 'restore', backup: backups.data[id] }] : force ? [{ id, action: 'default' }] : []
      )

  const raw = await runSplit(jobs)
  for (const j of jobs) {
    const r = raw[j.id] ?? { ok: false, error: 'No result' }
    if (r.ok) {
      // Keep the very first backup: it is the true Windows original.
      if (on && !(j.id in backups.data)) backups.data[j.id] = r.data ?? null
      if (!on) delete backups.data[j.id]
    }
    results[j.id] = { ok: r.ok, error: r.error }
  }
  backups.save()
  return results
}

/** Restore button: only undo what MISERY changed; never touch settings it didn't set. */
export const restoreAll = () => setTweaks(TWEAKS.map((t) => t.id), false, false)
