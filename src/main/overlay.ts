import { BrowserWindow, screen } from 'electron'
import { join } from 'node:path'
import type { CrosshairState } from '../shared/crosshair'

let win: BrowserWindow | null = null
let last: CrosshairState | null = null

export function createOverlay(): BrowserWindow {
  if (win && !win.isDestroyed()) return win
  const { bounds } = screen.getPrimaryDisplay()
  win = new BrowserWindow({
    ...bounds,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    alwaysOnTop: true,
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false, backgroundThrottling: false }
  })
  win.setAlwaysOnTop(true, 'screen-saver')
  win.setIgnoreMouseEvents(true) // click-through
  win.setVisibleOnAllWorkspaces(true)
  win.webContents.on('did-finish-load', () => last && win?.webContents.send('crosshair:state', last))
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(`${process.env.ELECTRON_RENDERER_URL}/overlay.html`)
  else win.loadFile(join(__dirname, '../renderer/overlay.html'))
  win.on('closed', () => (win = null))
  return win
}

export function setOverlayVisible(visible: boolean): void {
  const w = createOverlay()
  if (visible) {
    w.setBounds(screen.getPrimaryDisplay().bounds) // follow resolution changes
    w.showInactive()
    w.setAlwaysOnTop(true, 'screen-saver')
  } else w.hide()
}

export function updateOverlay(state: CrosshairState): void {
  last = state
  createOverlay().webContents.send('crosshair:state', state)
}

export function destroyOverlay(): void {
  win?.destroy()
  win = null
}
