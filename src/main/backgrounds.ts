import { app, dialog, protocol, type BrowserWindow } from 'electron'
import { createReadStream, existsSync, mkdirSync, copyFileSync, rmSync, statSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { Readable } from 'node:stream'
import { randomUUID } from 'node:crypto'

const SCHEME = 'misery-bg'
const TYPES: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.mp4': 'video/mp4', '.webm': 'video/webm'
}
const dir = () => join(app.getPath('userData'), 'backgrounds')

/** Must run before app 'ready'. */
export function registerBgScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
    { scheme: 'misery-wp', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
  ])
}

/** Serves copied background files, with Range support so looping video can seek. */
export function handleBgProtocol(): void {
  protocol.handle(SCHEME, (req) => {
    const file = join(dir(), basename(decodeURIComponent(new URL(req.url).pathname)))
    if (!existsSync(file)) return new Response('Not found', { status: 404 })
    const size = statSync(file).size
    const type = TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream'
    const range = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') ?? '')
    if (range) {
      const start = range[1] ? parseInt(range[1], 10) : 0
      const end = range[2] ? Math.min(parseInt(range[2], 10), size - 1) : size - 1
      if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
      const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream
      return new Response(body, {
        status: 206,
        headers: { 'Content-Type': type, 'Content-Length': String(end - start + 1), 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Access-Control-Allow-Origin': '*' }
      })
    }
    const body = Readable.toWeb(createReadStream(file)) as ReadableStream
    return new Response(body, { headers: { 'Content-Type': type, 'Content-Length': String(size), 'Accept-Ranges': 'bytes', 'Access-Control-Allow-Origin': '*' } })
  })
}

const MAX = 200 * 1024 * 1024

/** Lets the user pick a file, copies it into userData, returns its URL. */
export async function pickBackground(win: BrowserWindow | null): Promise<{ kind: 'image' | 'video'; url: string; name: string } | { error: string } | null> {
  const opts = { properties: ['openFile' as const], filters: [{ name: 'Images & video', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'mp4', 'webm'] }] }
  const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
  if (res.canceled || !res.filePaths[0]) return null
  const src = res.filePaths[0]
  const ext = extname(src).toLowerCase()
  if (!TYPES[ext]) return { error: 'Unsupported file type' }
  if (statSync(src).size > MAX) return { error: 'File is larger than 200 MB' }
  mkdirSync(dir(), { recursive: true })
  const name = `${randomUUID()}${ext}`
  copyFileSync(src, join(dir(), name))
  return { kind: ext === '.mp4' || ext === '.webm' ? 'video' : 'image', url: `${SCHEME}://bg/${name}`, name: basename(src) }
}

/** Deletes a previously copied custom background (ignores presets). */
export function removeBackground(url: string): void {
  if (!url.startsWith(`${SCHEME}://`)) return
  rmSync(join(dir(), basename(new URL(url).pathname)), { force: true })
}
