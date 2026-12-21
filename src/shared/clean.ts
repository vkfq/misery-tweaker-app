/** Extreme cleanup of the system drive (C:). Titles/descriptions are i18n keys. */
export interface CleanCategory { id: string; title: string; desc: string; deep?: boolean }

export const CLEAN_CATEGORIES: CleanCategory[] = [
  { id: 'temp', title: 'Temporary files', desc: 'User and Windows temp folders. Files in use are skipped.' },
  { id: 'wu', title: 'Windows Update downloads', desc: 'Already downloaded update packages and delivery cache.' },
  { id: 'logs', title: 'Logs and crash dumps', desc: 'Error reports, memory dumps and servicing logs.' },
  { id: 'browser', title: 'Browser cache', desc: 'Cache only: passwords, cookies and history stay.' },
  { id: 'apps', title: 'App cache', desc: 'Discord, Spotify and other apps. Logins stay.' },
  { id: 'thumbs', title: 'Thumbnail cache', desc: 'Windows rebuilds it on demand.' },
  { id: 'shader', title: 'Shader cache', desc: 'Games may stutter in the first matches while it rebuilds.', deep: true },
  { id: 'recycle', title: 'Recycle Bin', desc: 'Permanently empties the bin on C:.', deep: true },
  { id: 'hiber', title: 'Hibernation file', desc: 'Turns off hibernation and Fast Startup.', deep: true },
  { id: 'winsxs', title: 'Old Windows components', desc: 'Installed updates can no longer be uninstalled. Takes several minutes.', deep: true }
]

export type CleanMode = 'scan' | 'clean' | 'dry' | 'uninstall'
export type CleanItem =
  | { group: 'cat'; id: string; bytes: number | null }
  | { group: 'app'; id: string; name: string; bytes: number | null; locked: boolean }
  | { group: 'file'; id: string; name: string; bytes: number; dir: boolean; locked: boolean }

export type CleanEvent =
  | { type: 'item'; item: CleanItem }
  | { type: 'space'; free: number; total: number }
  | { type: 'step'; id: string; status: 'run' | 'ok' | 'fail'; bytes?: number; skipped?: number; msg?: string }
  | { type: 'error'; msg: string }
  | { type: 'done' }
