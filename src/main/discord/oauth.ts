import { safeStorage, shell } from 'electron'
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { JsonStore } from '../store'
import type { DiscordProfile } from '../../shared/discord'

declare const __DISCORD_ENV__: Record<string, string | undefined>
export const ENV = {
  clientId: __DISCORD_ENV__.DISCORD_CLIENT_ID ?? '',
  secret: __DISCORD_ENV__.DISCORD_CLIENT_SECRET ?? '',
  guildId: __DISCORD_ENV__.DISCORD_GUILD_ID ?? '',
  botToken: __DISCORD_ENV__.DISCORD_BOT_TOKEN ?? ''
}

const API = 'https://discord.com/api/v10'
const PORT = 53134
const REDIRECT = `http://127.0.0.1:${PORT}/callback`
const SCOPES = ['identify', 'guilds', 'guilds.members.read']

interface Tokens { access: string; refresh: string; expires: number }
let store: JsonStore<{ tokens: string | null }>

export function initOAuth(): void {
  store = new JsonStore('discord', { tokens: null })
}

// Tokens are encrypted with the Windows user's DPAPI key via safeStorage.
function saveTokens(t: Tokens | null): void {
  store.set({ tokens: t ? safeStorage.encryptString(JSON.stringify(t)).toString('base64') : null })
}
function loadTokens(): Tokens | null {
  if (!store.data.tokens) return null
  try {
    return JSON.parse(safeStorage.decryptString(Buffer.from(store.data.tokens, 'base64')))
  } catch {
    return null
  }
}

async function tokenRequest(body: Record<string, string>): Promise<Tokens> {
  const res = await fetch(`${API}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: ENV.clientId, client_secret: ENV.secret, ...body })
  })
  if (!res.ok) throw new Error(`Discord token request failed (${res.status})`)
  const j = (await res.json()) as { access_token: string; refresh_token: string; expires_in: number }
  return { access: j.access_token, refresh: j.refresh_token, expires: Date.now() + j.expires_in * 1000 - 60_000 }
}

async function accessToken(): Promise<string | null> {
  let t = loadTokens()
  if (!t) return null
  if (Date.now() > t.expires) {
    try {
      t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh })
      saveTokens(t)
    } catch {
      saveTokens(null)
      return null
    }
  }
  return t.access
}

/** Opens Discord's consent page in the browser and waits for the loopback redirect. */
export function login(): Promise<void> {
  if (!ENV.clientId || !ENV.secret) return Promise.reject(new Error('Set DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET in .env'))
  const state = randomBytes(16).toString('hex')
  return new Promise((resolve, reject) => {
    const page = (msg: string) =>
      `<!doctype html><body style="background:#09090b;color:#f4f4f5;font:14px Inter,system-ui;display:grid;place-items:center;height:100vh;margin:0"><div style="letter-spacing:.2em;text-transform:uppercase">${msg}</div></body>`
    const server = createServer(async (req, res) => {
      const url = new URL(req.url ?? '/', REDIRECT)
      if (url.pathname !== '/callback') return res.writeHead(404).end()
      const code = url.searchParams.get('code')
      const ok = code && url.searchParams.get('state') === state
      res.writeHead(200, { 'Content-Type': 'text/html' }).end(page(ok ? 'MISERY connected — you can close this tab' : 'Login cancelled'))
      done()
      if (!ok) return reject(new Error('Discord login was cancelled'))
      try {
        saveTokens(await tokenRequest({ grant_type: 'authorization_code', code: code!, redirect_uri: REDIRECT }))
        resolve()
      } catch (e) {
        reject(e)
      }
    })
    const timer = setTimeout(() => {
      done()
      reject(new Error('Discord login timed out'))
    }, 180_000)
    const done = () => {
      clearTimeout(timer)
      server.close()
    }
    server.once('error', (e) => reject(e))
    server.listen(PORT, '127.0.0.1', () => {
      const q = new URLSearchParams({ client_id: ENV.clientId, response_type: 'code', redirect_uri: REDIRECT, scope: SCOPES.join(' '), state, prompt: 'consent' })
      shell.openExternal(`https://discord.com/oauth2/authorize?${q}`)
    })
  })
}

export async function logout(): Promise<void> {
  const t = loadTokens()
  saveTokens(null)
  if (t) {
    fetch(`${API}/oauth2/token/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: ENV.clientId, client_secret: ENV.secret, token: t.access, token_type_hint: 'access_token' })
    }).catch(() => {})
  }
}

async function api<T>(path: string, token: string, bot = false): Promise<T | null> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `${bot ? 'Bot' : 'Bearer'} ${token}` } })
  if (res.status === 401 && !bot) {
    saveTokens(null)
    throw new Error('Discord session expired — connect again')
  }
  return res.ok ? ((await res.json()) as T) : null
}

const snowflakeDate = (id: string) => new Date(Number((BigInt(id) >> 22n) + 1420070400000n)).toISOString()

/** Returns null when not connected. */
export async function profile(): Promise<DiscordProfile | null> {
  const token = await accessToken()
  if (!token) return null
  const me = await api<{ id: string; username: string; global_name: string | null; avatar: string | null }>('/users/@me', token)
  if (!me) throw new Error('Could not load your Discord profile')
  const avatar = me.avatar
    ? `https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.png?size=128`
    : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(me.id) >> 22n) % 6n)}.png`

  const p: DiscordProfile = {
    id: me.id,
    username: me.username,
    displayName: me.global_name ?? me.username,
    avatar,
    createdAt: snowflakeDate(me.id),
    memberSince: null,
    role: null,
    server: null
  }

  const guilds = await api<{ id: string; name: string; approximate_member_count?: number; approximate_presence_count?: number }[]>('/users/@me/guilds?with_counts=true', token)
  const g = ENV.guildId ? guilds?.find((x) => x.id === ENV.guildId) : undefined
  if (g) {
    p.server = { name: g.name, members: g.approximate_member_count ?? null, online: g.approximate_presence_count ?? null }
    const m = await api<{ joined_at: string; roles: string[] }>(`/users/@me/guilds/${g.id}/member`, token)
    if (m) {
      p.memberSince = m.joined_at
      p.role = 'Member' // role names need DISCORD_BOT_TOKEN; OAuth only gives role IDs
      if (ENV.botToken && m.roles.length) {
        const roles = await api<{ id: string; name: string; position: number; color: number }[]>(`/guilds/${g.id}/roles`, ENV.botToken, true)
        const top = roles?.filter((r) => m.roles.includes(r.id)).sort((a, b) => b.position - a.position)[0]
        if (top) p.role = top.name
      }
    }
  }
  return p
}

export const configured = () => !!(ENV.clientId && ENV.secret)
