<p align="center">
  <img src="assets/cross.png" alt="MISERY" height="88" />
</p>

<h1 align="center">MISERY Tweaker</h1>

<p align="center">
  <em>Input, crosshair, and display calibration in one place.</em><br/>
  <sub>Windows 10/11 · x64 · Electron · React · TypeScript</sub>
</p>

<p align="center">
  <img alt="platform" src="https://img.shields.io/badge/platform-Windows%2010%2F11-111114?style=flat-square" />
  <img alt="electron" src="https://img.shields.io/badge/Electron-45-111114?style=flat-square" />
  <img alt="react" src="https://img.shields.io/badge/React-19-111114?style=flat-square" />
  <img alt="license" src="https://img.shields.io/badge/license-private-111114?style=flat-square" />
</p>

---

MISERY is a Windows utility for competitive players. It bundles reversible system tweaks, a click-through crosshair overlay, live display calibration and a few quality-of-life tools, behind a monochrome HUD interface.

Every change is backed up before it's made, so **Restore** always puts Windows back the way it was.

## Features

| Page | What it does |
| --- | --- |
| **Início** | Live status: crosshair, active tweaks, uptime, timer resolution and power plan. |
| **Usuário** | Discord account (OAuth2), server info, Rich Presence, and an activity history with filters. |
| **Otimizações** | Reversible Windows tweaks for mouse, keyboard and performance, with Essential / Complete / Restore presets. |
| **Mira** | Click-through crosshair overlay with a builder (color, thickness, length, gap, outline, center dot, T-style), a built-in library, uploads, and shareable codes. |
| **Tela** | Live gamma, saturation, temperature and contrast, DDC/CI brightness, saved looks, and game profiles that auto-switch on launch. |
| **Papéis de parede** | Apply bundled wallpapers as your Windows desktop background, with one-click restore of your original. |
| **Configurações** | App background, blur, grid overlay, language (Português/English), startup, tray, and performance options. |

Also included: a **Ctrl+K** command palette, **Ctrl+1…7** page shortcuts, undo toasts for destructive actions, and a polling-rate tester.

## Safety

- **Snapshots first.** Each tweak saves the original registry/power value before changing it.
- **Restore on exit.** Display changes (gamma, saturation, brightness) and the timer resolution are restored when MISERY closes.
- **No game hooks.** The overlay is a separate transparent window. MISERY never reads or writes game memory or files.
- **Admin only when needed.** The app requests administrator rights at launch because most tweaks write to system settings.

## Download

Grab the latest `MISERY Setup x.y.z.exe` from the **Releases** page and run it.

> Windows will show a UAC prompt on every launch. This is intentional: the app needs administrator rights to apply system tweaks.

## Building from source

Requirements: **Node.js 20+**, **npm**, Windows 10/11 x64.

```powershell
git clone <this-repo-url> misery
cd misery
npm install
npm run dev        # run in development
npm run build      # produce release/MISERY Setup x.y.z.exe
```

### Discord (optional)

Discord login and Rich Presence need your own Discord application. Copy `.env.example` to `.env` and fill in:

```ini
DISCORD_CLIENT_ID=
DISCORD_CLIENT_SECRET=
DISCORD_GUILD_ID=       # optional: server for join date / role / member count
DISCORD_BOT_TOKEN=      # optional: turns role IDs into role names
```

Add `http://127.0.0.1:53134/callback` as a redirect URI in your app's OAuth2 settings. Secrets are read at build time and never committed (`.env` is git-ignored).

## Project layout

```
src/
  main/            Electron main process: IPC, store, overlay, profiles, wallpapers, Discord
  preload/         contextBridge API exposed to the renderer
  native-tweaks/   PowerShell tweak library, display helper (C#), catalog
  shared/          types shared between processes
  renderer/src/    React UI: pages, components, i18n, motion tokens
assets/            logos, wallpapers
build/             app icon
scripts/           icon generator
```

## Stack

Electron 45 · React 19 · TypeScript · Tailwind CSS · Framer Motion · Zustand · Lenis · TanStack Virtual · lucide-react · electron-vite · electron-builder (NSIS)

## Design

The interface follows a **Tactical Monochrome HUD** style: near-black surfaces, silver accents, corner-bracket cards, JetBrains Mono for numbers, and motion kept to GPU-friendly `transform` and `opacity`. Status colors (emerald, amber, cyan) appear only on status dots.

<p align="center"><sub>© 2026 MISERY</sub></p>
