import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import source from './display-host.cs?raw'

export interface DisplayInfo { ok: boolean; panels: number; ddc: boolean; brightness: number }
export interface ApplyResult { ok: boolean; sat?: boolean; ramp?: boolean; error?: string }

let proc: ChildProcessWithoutNullStreams | null = null
let ready: Promise<DisplayInfo> | null = null
const waiting: ((v: any) => void)[] = []

/** Starts the helper on first use. The first stdout line is its device info. */
function host(): Promise<DisplayInfo> {
  if (ready) return ready
  const dir = join(tmpdir(), 'misery')
  mkdirSync(dir, { recursive: true })
  const script = join(dir, 'display-host.ps1')
  writeFileSync(script, `﻿Add-Type -TypeDefinition @'\r\n${source}\r\n'@\r\n[DispHost]::Run(${process.pid})\r\n`)
  proc = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script], { windowsHide: true })
  ready = new Promise((resolve, reject) => {
    waiting.push(resolve)
    proc!.once('error', reject)
  })
  createInterface({ input: proc.stdout }).on('line', (l) => {
    const r = waiting.shift()
    if (!r) return
    try {
      r(JSON.parse(l))
    } catch {
      r({ ok: false, error: l })
    }
  })
  proc.on('exit', () => {
    proc = null
    ready = null
    while (waiting.length) waiting.shift()!({ ok: false, error: 'Display helper stopped' })
  })
  return ready
}

async function send<T>(cmd: string): Promise<T> {
  await host()
  return new Promise<T>((resolve) => {
    waiting.push(resolve)
    proc!.stdin.write(cmd + '\n')
  })
}

const n = (v: number) => (Number.isFinite(v) ? v : 0).toFixed(4)

export const displayInfo = () => send<DisplayInfo>('info')
export const applyDisplay = (sat: number, temp: number, gamma: number, contrast: number) =>
  send<ApplyResult>(`apply ${n(sat / 100)} ${n(temp)} ${n(gamma)} ${n(contrast / 100)}`)
export const setBrightness = (pct: number) => send<ApplyResult>(`bright ${n(pct)}`)
export interface SysInfo { ok: boolean; timerMs: number; plan: string }
export const sysInfo = () => send<SysInfo>('sys')
export const processNames = () => send<{ ok: boolean; names: string[] }>('procs')
export const restoreDisplay = () => send<ApplyResult>('restore')

/** On quit: closing stdin makes the helper restore everything and exit. */
export function stopDisplay(): void {
  if (!proc) return
  proc.stdin.end()
  const p = proc
  setTimeout(() => p.kill(), 1500)
}
