import { execFile } from 'node:child_process'
import type { HwInfo } from '../shared/hardware'

const SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1 Name,NumberOfCores,NumberOfLogicalProcessors,MaxClockSpeed
$gpus = @(Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM,DriverVersion)
$vram = @{}
Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*' | ForEach-Object { if ($_.DriverDesc -and $_.'HardwareInformation.qwMemorySize') { $vram[$_.DriverDesc] = [double]$_.'HardwareInformation.qwMemorySize' } }
$gpus = $gpus | ForEach-Object { [pscustomobject]@{ Name = $_.Name; Driver = $_.DriverVersion; Vram = $(if ($vram.ContainsKey($_.Name)) { $vram[$_.Name] } else { $_.AdapterRAM }) } }
$mem = @(Get-CimInstance Win32_PhysicalMemory | Select-Object Manufacturer,Capacity,Speed,ConfiguredClockSpeed,SMBIOSMemoryType)
$board = Get-CimInstance Win32_BaseBoard | Select-Object -First 1 Manufacturer,Product
$sys = $null
try { $sys = (Get-Partition -DriveLetter C | Get-Disk).Number } catch {}
$disks = @(Get-PhysicalDisk | Select-Object DeviceId,FriendlyName,MediaType,BusType,Size)
[pscustomobject]@{ cpu = $cpu; gpus = $gpus; mem = $mem; board = $board; sysDisk = $sys; disks = $disks } | ConvertTo-Json -Depth 5 -Compress
`

const arr = <T>(v: T | T[] | null | undefined): T[] => (v == null ? [] : Array.isArray(v) ? v : [v])
const clean = (s: string) =>
  s.replace(/\((R|TM|tm|r)\)/g, '').replace(/\bCPU\b/g, '').replace(/@.*$/, '').replace(/\b\w+-Core( Processor)?\b/i, '').replace(/\bProcessor\b/i, '').replace(/\s+/g, ' ').trim()
const MEM_TYPE: Record<number, string> = { 20: 'DDR', 21: 'DDR2', 24: 'DDR3', 26: 'DDR4', 34: 'DDR5' }

let cache: Promise<HwInfo | null> | null = null

export function getHardware(): Promise<HwInfo | null> {
  cache ??= new Promise((resolve) => {
    const enc = Buffer.from(SCRIPT, 'utf16le').toString('base64')
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc], { windowsHide: true, timeout: 25000, maxBuffer: 4_000_000 }, (err, out) => {
      if (err) return resolve(null)
      try {
        const j = JSON.parse(out.trim())
        const gpus = arr<{ Name: string; Driver: string; Vram: number }>(j.gpus)
        const discreteRe = /nvidia|geforce|radeon rx|radeon pro|arc\b/i
        const g = gpus.find((x) => /nvidia|geforce/i.test(x.Name)) ?? gpus.find((x) => discreteRe.test(x.Name)) ?? gpus[0]
        const mem = arr<{ Manufacturer: string; Capacity: number; Speed: number; ConfiguredClockSpeed: number; SMBIOSMemoryType: number }>(j.mem)
        const disks = arr<{ DeviceId: string; FriendlyName: string; MediaType: string; BusType: string | number; Size: number }>(j.disks)
        const d = disks.find((x) => String(x.DeviceId) === String(j.sysDisk)) ?? disks[0]
        const bus = String(d?.BusType ?? '')
        const kind: 'NVMe' | 'SSD' | 'HDD' = /nvme|17/i.test(bus) ? 'NVMe' : /ssd/i.test(d?.MediaType ?? '') ? 'SSD' : /hdd/i.test(d?.MediaType ?? '') ? 'HDD' : 'SSD'
        const gb = (b: number) => Math.round((b / 1073741824) * 10) / 10
        const info: HwInfo = {
          cpu: { name: clean(j.cpu?.Name ?? 'CPU'), cores: j.cpu?.NumberOfCores ?? 0, threads: j.cpu?.NumberOfLogicalProcessors ?? 0, ghz: Math.round((j.cpu?.MaxClockSpeed ?? 0) / 10) / 100 },
          gpu: { name: (g?.Name ?? 'GPU').replace(/NVIDIA\s+/i, '').trim(), vramGB: g?.Vram ? Math.round(g.Vram / 1073741824) : null, driver: g?.Driver ?? '', discrete: !!g && discreteRe.test(g.Name) },
          ram: {
            totalGB: Math.round(mem.reduce((a, m) => a + (m.Capacity || 0), 0) / 1073741824),
            sticks: mem.length || 1,
            sizesGB: mem.map((m) => Math.round(m.Capacity / 1073741824)),
            speed: Math.max(0, ...mem.map((m) => m.ConfiguredClockSpeed || m.Speed || 0)),
            type: MEM_TYPE[mem[0]?.SMBIOSMemoryType] ?? 'DDR4',
            vendor: (mem[0]?.Manufacturer ?? '').trim()
          },
          disk: { name: (d?.FriendlyName ?? 'Disco').trim(), sizeGB: Math.round(gb(d?.Size ?? 0)), kind, bus },
          board: { vendor: (j.board?.Manufacturer ?? '').trim(), model: (j.board?.Product ?? 'Placa-mãe').trim() }
        }
        resolve(info)
      } catch { resolve(null) }
    })
  })
  return cache
}
