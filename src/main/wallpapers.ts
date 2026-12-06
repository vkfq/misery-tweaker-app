import { app, net, protocol } from 'electron'
import { execFile } from 'node:child_process'
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

/** Bundled Windows desktop wallpapers (assets/wallpapers), served to the renderer via misery-wp://. */
export const WP_SCHEME = 'misery-wp'
const EXT = new Set(['.jfif', '.jpg', '.jpeg', '.png', '.webp'])
const MIME: Record<string, string> = { '.jfif': 'image/jpeg', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }

let srcDir = ''
const backupFile = () => join(app.getPath('userData'), 'wallpaper-backup.json')
const appliedDir = () => join(app.getPath('userData'), 'wallpapers')

export interface Wallpaper { id: string; name: string; url: string }

export function initWallpapers(assetsDir: string): void {
  srcDir = join(assetsDir, 'wallpapers')
  protocol.handle(WP_SCHEME, async (req) => {
    const path = decodeURIComponent(new URL(req.url).pathname)
    const file = join(srcDir, path.startsWith('/thumbs/') ? 'thumbs' : '', basename(path)) // small previews for the grid
    const type = MIME[extname(file).toLowerCase()]
    if (!type) return new Response('Not found', { status: 404 })
    const res = await net.fetch(pathToFileURL(file).toString()).catch(() => null)
    if (!res?.ok) return new Response('Not found', { status: 404 })
    return new Response(res.body, { headers: { 'Content-Type': type, 'Cache-Control': 'max-age=3600' } })
  })
}

/** Scanned on every call, so adding/removing files in assets/wallpapers updates the catalog. */
export async function listWallpapers(): Promise<Wallpaper[]> {
  const files = await readdir(srcDir).catch(() => [] as string[])
  const thumbs = new Set(await readdir(join(srcDir, 'thumbs')).catch(() => [] as string[]))
  return files
    .filter((f) => EXT.has(extname(f).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((f) => ({ id: f, name: basename(f, extname(f)).replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()), url: `${WP_SCHEME}://wp/${thumbs.has(f) ? 'thumbs/' : ''}${encodeURIComponent(f)}` }))
}

const ps = (script: string) =>
  new Promise<string>((resolve, reject) =>
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { windowsHide: true, timeout: 20000 }, (err, out) =>
      err ? reject(err) : resolve(out.trim())
    )
  )
const q = (s: string) => `'${s.replace(/'/g, "''")}'`

const SPI = `Add-Type -Namespace W -Name U -MemberDefinition '[DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)] public static extern bool SystemParametersInfo(int a, int b, string c, int d);';`
const KEY = `'HKCU:\\Control Panel\\Desktop'`

/** SPI_SETDESKWALLPAPER with SPIF_UPDATEINIFILE | SPIF_SENDCHANGE, after writing the fit mode. */
async function setDesktop(path: string, style: string, tile: string): Promise<boolean> {
  const out = await ps(
    `${SPI} Set-ItemProperty ${KEY} -Name WallpaperStyle -Value ${q(style)}; Set-ItemProperty ${KEY} -Name TileWallpaper -Value ${q(tile)}; [W.U]::SystemParametersInfo(0x14, 0, ${q(path)}, 3)`
  )
  return /True/i.test(out)
}

interface Backup { Wallpaper: string; WallpaperStyle: string; TileWallpaper: string }

export async function applyWallpaper(id: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const src = join(srcDir, basename(id))
    if (!EXT.has(extname(src).toLowerCase())) return { ok: false, error: 'Unsupported file' }
    // Snapshot the user's own wallpaper once, before MISERY's first change.
    const hasBackup = await readFile(backupFile(), 'utf8').then(() => true, () => false)
    if (!hasBackup) {
      const raw = await ps(`$d = Get-ItemProperty ${KEY}; @{ Wallpaper = [string]$d.Wallpaper; WallpaperStyle = [string]$d.WallpaperStyle; TileWallpaper = [string]$d.TileWallpaper } | ConvertTo-Json -Compress`)
      await writeFile(backupFile(), raw)
    }
    // Copy out of the install folder so the wallpaper survives app updates/uninstall. .jfif → .jpg for Windows.
    await mkdir(appliedDir(), { recursive: true })
    const dest = join(appliedDir(), basename(id, extname(id)) + (extname(id).toLowerCase() === '.jfif' ? '.jpg' : extname(id)))
    await copyFile(src, dest)
    const ok = await setDesktop(dest, '2', '0') // Stretch
    return ok ? { ok } : { ok, error: 'Windows refused the wallpaper' }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

export async function restoreWallpaper(): Promise<{ ok: boolean; error?: string }> {
  try {
    const raw = await readFile(backupFile(), 'utf8').catch(() => null)
    if (!raw) return { ok: false, error: 'Nothing to restore' }
    const b = JSON.parse(raw.replace(/^﻿/, '')) as Backup
    const ok = await setDesktop(b.Wallpaper ?? '', b.WallpaperStyle || '10', b.TileWallpaper || '0')
    if (ok) await rm(backupFile(), { force: true })
    return ok ? { ok } : { ok, error: 'Windows refused the wallpaper' }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

export const hasWallpaperBackup = () => readFile(backupFile(), 'utf8').then(() => true, () => false)
