import { create } from 'zustand'
import { APPEARANCE_DEFAULTS, type Appearance } from '../../shared/appearance'

export type Page = 'home' | 'aggressive' | 'cleanup' | 'user' | 'tweaks' | 'crosshair' | 'display' | 'wallpapers' | 'settings'
export type HistoryKind = 'TWEAKS' | 'CROSSHAIR' | 'DISPLAY' | 'SYSTEM'
export interface HistoryEntry { id: number; t: number; kind: HistoryKind; msg: string }
export interface Toast { id: number; msg: string; ms: number; action?: { label: string; fn: () => void } }

interface AppState {
  page: Page
  dir: number
  startedAt: number
  crosshairActive: boolean
  activeTweaks: string[]
  history: HistoryEntry[]
  toasts: Toast[]
  reduceMotion: boolean
  performanceMode: boolean
  windowActive: boolean
  appearance: Appearance
  lang: 'pt-BR' | 'en'
  go: (p: Page) => void
  log: (kind: HistoryKind, msg: string) => void
  toast: (msg: string) => void
  /** Optimistic action: UI already changed; `commit` runs after the toast unless the user hits Undo. */
  undoable: (msg: string, undoLabel: string, commit: () => void, undo: () => void) => void
  dismiss: (id: number) => void
  set: (p: Partial<AppState>) => void
}

const order: Page[] = ['home', 'aggressive', 'cleanup', 'user', 'tweaks', 'crosshair', 'display', 'wallpapers', 'settings']
let seq = 0

export const useApp = create<AppState>((set, get) => ({
  page: 'home',
  dir: 1,
  startedAt: Date.now(),
  crosshairActive: false,
  activeTweaks: [],
  history: [],
  toasts: [],
  reduceMotion: false,
  performanceMode: true,
  windowActive: true,
  appearance: APPEARANCE_DEFAULTS,
  lang: 'pt-BR',
  go: (p) => set({ page: p, dir: order.indexOf(p) >= order.indexOf(get().page) ? 1 : -1 }),
  log: (kind, msg) => {
    const e: HistoryEntry = { id: Date.now() * 1000 + (++seq % 1000), t: Date.now(), kind, msg }
    window.misery.history.add(e) // persisted to history.json by main
    set((s) => ({ history: [e, ...s.history].slice(0, 1000) }))
  },
  toast: (msg) => {
    const id = ++seq
    set((s) => ({ toasts: [...s.toasts, { id, msg, ms: 3200 }] }))
    setTimeout(() => get().dismiss(id), 3200)
  },
  undoable: (msg, undoLabel, commit, undo) => {
    const id = ++seq
    let done = false
    const timer = setTimeout(() => { done = true; commit(); get().dismiss(id) }, 4500)
    const fn = () => {
      if (done) return
      done = true
      clearTimeout(timer)
      undo()
      get().dismiss(id)
    }
    set((s) => ({ toasts: [...s.toasts, { id, msg, ms: 4500, action: { label: undoLabel, fn } }] }))
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  set: (p) => set(p)
}))
