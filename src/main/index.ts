import { app, BrowserWindow, globalShortcut, ipcMain, Menu, nativeImage, shell, Tray } from 'electron'
import { join } from 'node:path'
import { JsonStore } from './store'
import { createOverlay, destroyOverlay, setOverlayVisible, updateOverlay } from './overlay'
import { initTweaks, restoreAll, setTweaks, stopTimer, tweakStatus, TWEAKS, type TweakId } from '../native-tweaks'
import { BUILDER_DEFAULTS, CROSSHAIR_DEFAULTS, type CrosshairState, type SavedCrosshair } from '../shared/crosshair'
import { isNeutral, NEUTRAL, type DisplayLook, type SavedLook } from '../shared/display'
import { applyDisplay, displayInfo, restoreDisplay, setBrightness, stopDisplay, sysInfo } from '../native-tweaks/display'
import type { GameProfile } from '../shared/profiles'
import { activeProfile, startProfileWatcher, stopProfileWatcher } from './profiles'
import { APPEARANCE_DEFAULTS, type Appearance } from '../shared/appearance'
import { handleBgProtocol, pickBackground, registerBgScheme, removeBackground } from './backgrounds'
import { configured, ENV, initOAuth, login, logout, profile } from './discord/oauth'
import { DiscordRpc } from './discord/rpc'
import { setStartup } from './startup'
import { applyWallpaper, hasWallpaperBackup, initWallpapers, listWallpapers, restoreWallpaper } from './wallpapers'
import type { DiscordState } from '../shared/discord'
import { getHardware } from './hardware'
import type { CleanMode } from '../shared/clean'
import { runAggressive, runClean, type AggMode } from '../native-tweaks/aggressive'

registerBgScheme()

const assetsDir = app.isPackaged ? join(process.resourcesPath, 'assets') : join(__dirname, '../../assets')
// Packaged: the exe's embedded icon (build/icon.ico) drives taskbar/shortcut.
const iconPath = app.isPackaged ? undefined : join(__dirname, '../../build/icon.ico')

interface Config {
  minimizeToTray: boolean
  launchOnStartup: boolean
  discordRpc: boolean
  crosshairHotkey: string
  crosshairActive: boolean
  crosshair: CrosshairState
  savedCrosshairs: SavedCrosshair[]
  display: DisplayLook
  savedLooks: SavedLook[]
  appearance: Appearance
  reduceMotion: boolean
  performanceMode: boolean
  language: 'pt-BR' | 'en'
  profiles: GameProfile[]
  profilesAuto: boolean
}
const config = new JsonStore<Config>('config', {
  minimizeToTray: true,
  launchOnStartup: false,
  discordRpc: false,
  crosshairHotkey: 'Ctrl+Shift+X',
  crosshairActive: false,
  crosshair: { src: null, name: '', ...CROSSHAIR_DEFAULTS, builder: BUILDER_DEFAULTS },
  savedCrosshairs: [],
  display: NEUTRAL,
  savedLooks: [],
  appearance: APPEARANCE_DEFAULTS,
  reduceMotion: false,
  performanceMode: true,
  language: 'pt-BR',
  profiles: [],
  profilesAuto: true
})

let main: BrowserWindow | null = null
let tray: Tray | null = null
let quitting = false
const sessionStart = Date.now()
const rpc = new DiscordRpc(ENV.clientId)
interface HistoryEntry { id: number; t: number; kind: string; msg: string }
let history: JsonStore<{ entries: HistoryEntry[] }>

function createMain(): void {
  main = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1040,
    minHeight: 680,
    frame: false,
    show: false,
    backgroundColor: '#09090b',
    icon: iconPath,
    title: 'MISERY',
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false }
  })
  main.once('ready-to-show', () => main?.show())
  main.on('maximize', () => main?.webContents.send('win:maximized', true))
  main.on('unmaximize', () => main?.webContents.send('win:maximized', false))
  // Performance Mode: renderer pauses FX while MISERY is minimized, hidden or in the background (e.g. a game has focus).
  const vis = () => main?.webContents.send('win:active', !!main && main.isVisible() && !main.isMinimized() && main.isFocused())
  for (const ev of ['minimize', 'restore', 'hide', 'show', 'blur', 'focus'] as const) main.on(ev as 'show', vis)
  main.on('close', (e) => {
    if (!quitting && config.data.minimizeToTray) {
      e.preventDefault()
      main?.hide()
    }
  })
  main.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
  if (process.env.ELECTRON_RENDERER_URL) main.loadURL(process.env.ELECTRON_RENDERER_URL)
  else main.loadFile(join(__dirname, '../renderer/index.html'))
}

function setTrayMenu(): void {
  const pt = config.data.language !== 'en'
  tray?.setContextMenu(
    Menu.buildFromTemplate([
      { label: pt ? 'Abrir MISERY' : 'Open MISERY', click: () => main?.show() },
      { label: pt ? 'Ligar/Desligar Mira' : 'Toggle Crosshair', click: () => toggleCrosshair() },
      { type: 'separator' },
      { label: pt ? 'Sair' : 'Quit', click: () => { quitting = true; app.quit() } }
    ])
  )
}

function createTray(): void {
  const img = nativeImage.createFromPath(join(assetsDir, 'cross.png')).resize({ width: 16, height: 16 })
  tray = new Tray(img)
  tray.setToolTip('MISERY')
  setTrayMenu()
  tray.on('click', () => main?.show())
}

function toggleCrosshair(force?: boolean): boolean {
  const next = force ?? !config.data.crosshairActive
  config.set({ crosshairActive: next })
  setOverlayVisible(next)
  main?.webContents.send('crosshair:active', next)
  return next
}

function registerHotkey(accel: string): boolean {
  globalShortcut.unregisterAll()
  try {
    return globalShortcut.register(accel.replace(/Ctrl/g, 'CommandOrControl'), () => toggleCrosshair())
  } catch {
    return false
  }
}

/** Applies a crosshair + display bundle and tells the renderer so its pages stay in sync. */
function applyBundle(p: { crosshair: CrosshairState; crosshairOn: boolean; look: DisplayLook }): void {
  updateOverlay(p.crosshair)
  config.data.crosshair = p.crosshair
  config.set({ display: p.look })
  toggleCrosshair(p.crosshairOn)
  applyDisplay(p.look.sat, p.look.temp, p.look.gamma, p.look.contrast)
  main?.webContents.send('profiles:applied', { crosshair: p.crosshair, look: p.look })
}

function registerIpc(): void {
  ipcMain.on('win:minimize', () => main?.minimize())
  ipcMain.on('win:maximize', () => (main?.isMaximized() ? main.unmaximize() : main?.maximize()))
  ipcMain.on('win:close', () => main?.close())

  ipcMain.handle('config:get', () => config.data)
  ipcMain.handle('config:set', (_e, patch: Partial<Config>) => {
    if (patch.launchOnStartup !== undefined) setStartup(patch.launchOnStartup).catch((e) => console.error('startup', e))
    if (patch.discordRpc !== undefined) rpc.setEnabled(patch.discordRpc)
    const next = config.set(patch)
    if (patch.language) setTrayMenu()
    return next
  })

  // ----- Discord -----
  const discordState = async (): Promise<DiscordState> => {
    const base = { configured: configured(), rpc: rpc.connected }
    try {
      return { ...base, profile: await profile() }
    } catch (e) {
      return { ...base, profile: null, error: (e as Error).message }
    }
  }
  ipcMain.handle('discord:state', discordState)
  ipcMain.handle('discord:login', async () => {
    try {
      await login()
      main?.show()
      main?.focus()
    } catch (e) {
      return { ...(await discordState()), error: (e as Error).message }
    }
    return discordState()
  })
  ipcMain.handle('discord:logout', async () => {
    await logout()
    return discordState()
  })
  ipcMain.on('discord:activity', (_e, tweaks: number) =>
    rpc.setActivity(config.data.language === 'en'
      ? { details: 'Using MISERY', state: `${tweaks} tweak${tweaks === 1 ? '' : 's'} active`, start: sessionStart }
      : { details: 'Usando MISERY', state: `${tweaks} otimizaç${tweaks === 1 ? 'ão ativa' : 'ões ativas'}`, start: sessionStart })
  )

  // ----- History (local audit log) -----
  ipcMain.handle('history:get', () => history.data.entries)
  ipcMain.on('history:add', (_e, entry: HistoryEntry) => {
    history.data.entries = [entry, ...history.data.entries].slice(0, 1000)
    history.saveSoon(500)
  })
  ipcMain.handle('history:clear', () => history.set({ entries: [] }))

  ipcMain.handle('crosshair:toggle', (_e, force?: boolean) => toggleCrosshair(force))
  ipcMain.handle('crosshair:get', () => ({ state: config.data.crosshair, saved: config.data.savedCrosshairs, hotkey: config.data.crosshairHotkey }))
  ipcMain.on('crosshair:update', (_e, s: CrosshairState) => {
    updateOverlay(s)
    config.data.crosshair = s
    config.saveSoon(300) // sliders fire fast; don't hammer the disk
  })
  ipcMain.handle('crosshair:saved', (_e, list: SavedCrosshair[]) => config.set({ savedCrosshairs: list }).savedCrosshairs)
  ipcMain.handle('crosshair:hotkey', (_e, accel: string) => {
    const ok = registerHotkey(accel)
    if (ok) config.set({ crosshairHotkey: accel })
    else registerHotkey(config.data.crosshairHotkey) // keep the old one working
    return ok
  })
  ipcMain.on('crosshair:hotkeyPause', (_e, paused: boolean) =>
    paused ? globalShortcut.unregisterAll() : registerHotkey(config.data.crosshairHotkey)
  )

  ipcMain.handle('bg:pick', () => pickBackground(main))
  ipcMain.handle('bg:set', (_e, a: Appearance) => {
    const prev = config.data.appearance.bgValue
    if (prev !== a.bgValue) removeBackground(prev) // don't leave old copies behind
    return config.set({ appearance: a }).appearance
  })
  ipcMain.handle('app:version', () => app.getVersion())

  ipcMain.handle('display:get', async () => ({ look: config.data.display, saved: config.data.savedLooks, info: await displayInfo() }))
  ipcMain.handle('display:apply', async (_e, l: DisplayLook) => {
    config.set({ display: l })
    return applyDisplay(l.sat, l.temp, l.gamma, l.contrast)
  })
  ipcMain.handle('display:brightness', (_e, pct: number) => setBrightness(pct))
  ipcMain.handle('display:restore', async () => {
    config.set({ display: NEUTRAL })
    return restoreDisplay()
  })
  ipcMain.handle('display:saved', (_e, list: SavedLook[]) => config.set({ savedLooks: list }).savedLooks)

  ipcMain.handle('wp:list', async () => ({ list: await listWallpapers(), canRestore: await hasWallpaperBackup() }))
  ipcMain.handle('wp:apply', (_e, id: string) => applyWallpaper(id))
  ipcMain.handle('wp:restore', () => restoreWallpaper())
  ipcMain.handle('sys:info', () => sysInfo())
  ipcMain.handle('hw:get', () => getHardware())
  ipcMain.handle('profiles:get', () => ({ list: config.data.profiles, auto: config.data.profilesAuto, active: activeProfile() }))
  ipcMain.handle('profiles:set', (_e, list: GameProfile[]) => config.set({ profiles: list }).profiles)
  ipcMain.handle('profiles:auto', (_e, v: boolean) => config.set({ profilesAuto: v }).profilesAuto)
  ipcMain.handle('profiles:apply', (_e, p: GameProfile) => applyBundle(p))

  ipcMain.handle('tweaks:list', () => TWEAKS)
  ipcMain.handle('tweaks:status', () => tweakStatus())
  ipcMain.handle('tweaks:set', (_e, ids: TweakId[], on: boolean) => setTweaks(ids, on))
  ipcMain.handle('tweaks:restoreAll', () => restoreAll())
  ipcMain.handle('clean:run', (e, mode: CleanMode, ids: string[]) =>
    runClean(mode, ids ?? [], (ev) => { if (!e.sender.isDestroyed()) e.sender.send('clean:event', ev) })
  )
  ipcMain.handle('agg:run', (e, mode: AggMode, steps: string[], game: string) =>
    runAggressive(mode, steps ?? [], game ?? 'valorant', (ev) => { if (!e.sender.isDestroyed()) e.sender.send('agg:event', ev) })
  )
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => { main?.show(); main?.focus() })
  app.whenReady().then(() => {
    app.setAppUserModelId('com.misery.app')
    initTweaks()
    initOAuth()
    history = new JsonStore('history', { entries: [] as HistoryEntry[] })
    rpc.onStatus = (v) => main?.webContents.send('discord:rpc', v)
    rpc.setEnabled(config.data.discordRpc)
    handleBgProtocol()
    initWallpapers(assetsDir)
    registerIpc()
    createMain()
    createTray()
    createOverlay()
    updateOverlay(config.data.crosshair)
    registerHotkey(config.data.crosshairHotkey)
    if (config.data.crosshairActive) setOverlayVisible(true)
    const l = config.data.display
    if (!isNeutral(l)) applyDisplay(l.sat, l.temp, l.gamma, l.contrast) // re-apply last look
    startProfileWatcher({
      list: () => config.data.profiles,
      enabled: () => config.data.profilesAuto,
      current: () => ({ crosshair: config.data.crosshair, crosshairOn: config.data.crosshairActive, look: config.data.display }),
      apply: applyBundle,
      notify: (id) => main?.webContents.send('profiles:active', id)
    })
  })
  app.on('before-quit', () => {
    quitting = true
    globalShortcut.unregisterAll()
    stopProfileWatcher()
    destroyOverlay()
    stopTimer() // registry/power tweaks persist by design; timer is session-only
    history?.flush()
    config.flush()
    rpc.setEnabled(false)
    stopDisplay() // helper restores original gamma ramp, saturation and brightness
  })
  app.on('window-all-closed', () => app.quit())
}
