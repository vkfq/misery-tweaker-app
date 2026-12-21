import { contextBridge, ipcRenderer } from 'electron'
import type { TweakId, TweakMeta, TweakResult } from '../native-tweaks/catalog'
import type { CrosshairState, SavedCrosshair } from '../shared/crosshair'
import type { DisplayLook, SavedLook } from '../shared/display'
import type { Appearance } from '../shared/appearance'
import type { DiscordState } from '../shared/discord'
import type { GameProfile } from '../shared/profiles'
import type { AggEvent } from '../shared/aggressive'
import type { CleanEvent, CleanMode } from '../shared/clean'
import type { HwInfo } from '../shared/hardware'

type HistoryEntry = { id: number; t: number; kind: 'TWEAKS' | 'CROSSHAIR' | 'DISPLAY' | 'SYSTEM'; msg: string }
import type { ApplyResult, DisplayInfo, SysInfo } from '../native-tweaks/display'

const on = (ch: string, cb: (v: any) => void) => {
  const fn = (_: unknown, v: any) => cb(v)
  ipcRenderer.on(ch, fn)
  return (): void => {
    ipcRenderer.removeListener(ch, fn)
  }
}

const api = {
  win: {
    minimize: () => ipcRenderer.send('win:minimize'),
    maximize: () => ipcRenderer.send('win:maximize'),
    close: () => ipcRenderer.send('win:close'),
    onMaximized: (cb: (v: boolean) => void) => on('win:maximized', cb)
  },
  config: {
    get: () => ipcRenderer.invoke('config:get'),
    set: (patch: Record<string, unknown>) => ipcRenderer.invoke('config:set', patch)
  },
  crosshair: {
    toggle: (force?: boolean): Promise<boolean> => ipcRenderer.invoke('crosshair:toggle', force),
    update: (state: CrosshairState) => ipcRenderer.send('crosshair:update', state),
    get: (): Promise<{ state: CrosshairState; saved: SavedCrosshair[]; hotkey: string }> => ipcRenderer.invoke('crosshair:get'),
    setSaved: (list: SavedCrosshair[]): Promise<SavedCrosshair[]> => ipcRenderer.invoke('crosshair:saved', list),
    setHotkey: (accel: string): Promise<boolean> => ipcRenderer.invoke('crosshair:hotkey', accel),
    pauseHotkey: (paused: boolean) => ipcRenderer.send('crosshair:hotkeyPause', paused),
    onActive: (cb: (v: boolean) => void) => on('crosshair:active', cb),
    onState: (cb: (v: any) => void) => on('crosshair:state', cb)
  },
  bg: {
    pick: (): Promise<{ kind: 'image' | 'video'; url: string; name: string } | { error: string } | null> => ipcRenderer.invoke('bg:pick'),
    set: (a: Appearance): Promise<Appearance> => ipcRenderer.invoke('bg:set', a)
  },
  onActive: (cb: (v: boolean) => void) => on('win:active', cb),
  discord: {
    state: (): Promise<DiscordState> => ipcRenderer.invoke('discord:state'),
    login: (): Promise<DiscordState> => ipcRenderer.invoke('discord:login'),
    logout: (): Promise<DiscordState> => ipcRenderer.invoke('discord:logout'),
    activity: (tweaks: number) => ipcRenderer.send('discord:activity', tweaks),
    onRpc: (cb: (v: boolean) => void) => on('discord:rpc', cb)
  },
  history: {
    get: (): Promise<HistoryEntry[]> => ipcRenderer.invoke('history:get'),
    add: (e: HistoryEntry) => ipcRenderer.send('history:add', e),
    clear: (): Promise<unknown> => ipcRenderer.invoke('history:clear')
  },
  display: {
    get: (): Promise<{ look: DisplayLook; saved: SavedLook[]; info: DisplayInfo }> => ipcRenderer.invoke('display:get'),
    apply: (l: DisplayLook): Promise<ApplyResult> => ipcRenderer.invoke('display:apply', l),
    brightness: (pct: number): Promise<ApplyResult> => ipcRenderer.invoke('display:brightness', pct),
    restore: (): Promise<ApplyResult> => ipcRenderer.invoke('display:restore'),
    setSaved: (list: SavedLook[]): Promise<SavedLook[]> => ipcRenderer.invoke('display:saved', list)
  },
  wallpapers: {
    list: (): Promise<{ list: { id: string; name: string; url: string }[]; canRestore: boolean }> => ipcRenderer.invoke('wp:list'),
    apply: (id: string): Promise<{ ok: boolean; error?: string }> => ipcRenderer.invoke('wp:apply', id),
    restore: (): Promise<{ ok: boolean; error?: string }> => ipcRenderer.invoke('wp:restore')
  },
  hw: { get: (): Promise<HwInfo | null> => ipcRenderer.invoke('hw:get') },
  sys: { info: (): Promise<SysInfo> => ipcRenderer.invoke('sys:info') },
  profiles: {
    get: (): Promise<{ list: GameProfile[]; auto: boolean; active: string | null }> => ipcRenderer.invoke('profiles:get'),
    set: (list: GameProfile[]): Promise<GameProfile[]> => ipcRenderer.invoke('profiles:set', list),
    auto: (v: boolean): Promise<boolean> => ipcRenderer.invoke('profiles:auto', v),
    apply: (p: GameProfile): Promise<void> => ipcRenderer.invoke('profiles:apply', p),
    onActive: (cb: (id: string | null) => void) => on('profiles:active', cb),
    onApplied: (cb: (v: { crosshair: CrosshairState; look: DisplayLook }) => void) => on('profiles:applied', cb)
  },
  agg: {
    run: (mode: 'diag' | 'metrics' | 'apply' | 'dry' | 'wu-on' | 'wu-off', steps: string[] = [], game: 'valorant' | 'roblox' = 'valorant'): Promise<void> => ipcRenderer.invoke('agg:run', mode, steps, game),
    onEvent: (cb: (e: AggEvent) => void) => on('agg:event', cb)
  },
  clean: {
    run: (mode: CleanMode, ids: string[] = []): Promise<void> => ipcRenderer.invoke('clean:run', mode, ids),
    onEvent: (cb: (e: CleanEvent) => void) => on('clean:event', cb)
  },
  tweaks: {
    list: (): Promise<TweakMeta[]> => ipcRenderer.invoke('tweaks:list'),
    status: (): Promise<Record<string, boolean>> => ipcRenderer.invoke('tweaks:status'),
    set: (ids: TweakId[], on: boolean): Promise<Record<string, TweakResult>> => ipcRenderer.invoke('tweaks:set', ids, on),
    restoreAll: (): Promise<Record<string, TweakResult>> => ipcRenderer.invoke('tweaks:restoreAll')
  }
}

contextBridge.exposeInMainWorld('misery', api)
export type MiseryApi = typeof api
