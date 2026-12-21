# MISERY — Claude instructions

## Token rules (follow strictly)
- Be terse. No preambles, recaps, or restating the request. Answer in ≤5 lines unless code is required.
- Don't explain code you wrote unless asked. No "here's what I did" summaries beyond 1–3 bullets.
- Prefer `Edit` over rewriting whole files. Never re-read a file you just wrote/edited.
- Read only the lines you need (`offset`/`limit`, `Grep`). Don't explore the whole tree.
- No subagents, workflows, skills, or brainstorming unless the user asks.
- Don't ask clarifying questions when a sensible default exists — pick it and note it in one line.
- Don't paste large code blocks in chat; write them to files.
- Work in small increments: one feature/page per message unless told otherwise.
- The user won't re-paste the spec: this file IS the spec. Don't ask for it again.

## Project
Windows 10/11 x64 desktop utility for competitive gamers. Stack: **Electron + React 18 + TS + Tailwind + framer-motion + lucide-react**, Vite, electron-builder (NSIS).
Folders: `src/main` (main process, IPC), `src/preload`, `src/native-tweaks` (registry/powercfg/ntdll/gdi32/dxva2 via PowerShell or koffi FFI), `src/overlay` (crosshair window), `src/renderer` (UI).
Every tweak: snapshot original value to JSON backup store before change → fully reversible; restore on `Restore` and (for timer/gamma) on app exit.

## Assets
- `assets/logo.png` = wordmark, `assets/cross.png` = crucifix mark (both transparent). Served at `./logo.png`, `./cross.png` in renderer.
- `build/icon.ico` generated from cross.png by `npm run icon` (delete it to regenerate, or drop in a real .ico).

## Status
Scaffold done: frameless window, titlebar, sidebar, splash, page transitions, toasts, tray, overlay window + hotkey IPC, JSON store, Home page. Tweaks done: `src/native-tweaks/tweaks.ps1` (PS lib: apply/restore/default/status, run via temp script; admin jobs batched into one UAC prompt), `catalog.ts` (meta), `index.ts` (runner, backups in `tweak-backups.json`, timer = helper PS process). Toggle off w/o backup → Windows defaults; Restore button only undoes MISERY's own changes.
Crosshair done: `pages/Crosshair.tsx`, `crosshairs.ts` (9 SVG presets), `components/Slider.tsx`, shared types `src/shared/crosshair.ts`; state + saved list in config.json; overlay sizes in physical px (DPI-compensated, pixel-snapped).
Display done: `native-tweaks/display-host.cs` (C# in a helper PS process over stdin: gamma ramp via SetDeviceGammaRamp, saturation via MagSetFullscreenColorEffect, DDC/CI via dxva2; restores on stdin close or parent death), `display.ts` (Node bridge), `shared/display.ts` (presets), `pages/Display.tsx`. Added Contrast slider (not in original spec).
Settings done: `shared/appearance.ts` (CSS bg presets), `main/backgrounds.ts` (`misery-bg://` protocol w/ Range, files copied to userData/backgrounds), `components/Background.tsx`, `pages/Settings.tsx`. Performance Mode pauses FX on minimize/blur (`win:active`). User done: `main/discord/oauth.ts` (loopback OAuth2 on 127.0.0.1:53134, DPAPI-encrypted tokens via safeStorage), `main/discord/rpc.ts` (raw IPC-pipe Rich Presence, asset key `misery`), history persisted in `history.json`. DISCORD_* env baked into main via `__DISCORD_ENV__` define. Presence dot = Discord app detected (real idle/DND needs a bot).
All pages built. `npm run build` → `release/MISERY Setup 1.0.0.exe` (verified: launches, icon embedded). All npm deps are devDependencies on purpose (Vite bundles them; keeps app.asar ~1.6 MB) — keep new runtime libs there too unless main needs them unbundled. Discord login verified by user. Not yet done: code signing.
i18n: `renderer/src/i18n.ts` — keys are English text, `PT` table holds pt-BR (default); use `useT()` in components, `t()` in callbacks; tweak titles via `TWEAK_PT`. New UI text MUST go through t() and get a PT entry.
Packaged exe is `requireAdministrator`; launch-on-startup uses a scheduled task (`main/startup.ts`) because Windows skips elevated apps in the Run key. Testing dev build while installed app runs: pass `--user-data-dir=<tmp>` (single-instance lock).
Crosshair builder: `buildCrosshair()` in `crosshairs.ts`, params in `CrosshairState.builder`. SVGs use preserveAspectRatio="none" so W/H stretch independently.
Discord invite: `DISCORD_INVITE` in `components/Chrome.tsx` (sidebar button + User page).
v1.1 polish: motion tokens in `renderer/src/motion.ts` (no animated filter/width/box-shadow; spotlight = rAF transform). `JsonStore.set` is async+coalesced (`saveSoon`), `flush()` on quit; tweak backups still use sync `save()`. Undo toasts via `useApp().undoable` (commit deferred 4.5s). `components/Palette.tsx` (Ctrl+K, Ctrl+1..6, Esc). Lenis on `<main>` (off with Reduce Motion / paused FX); inner scrollers need `data-lenis-prevent`. History list virtualized (@tanstack/react-virtual). Share codes `codes.ts` (MSRY-X1./MSRY-D1.). Display helper also answers `sys` (timer res, power plan) and `procs` (process names). Game profiles: `shared/profiles.ts`, `main/profiles.ts` (3s poll, snapshot+restore), UI `components/Profiles.tsx` on Display page. Readouts/polling tester: `components/Readouts.tsx`.
Wallpapers page: `main/wallpapers.ts` (scans `assets/wallpapers` on each list, `misery-wp://` scheme, copies to userData/wallpapers, Stretch + SPI_SETDESKWALLPAPER via PowerShell; original snapshot in `wallpaper-backup.json`, deleted on Restore), `pages/Wallpapers.tsx`. Slider `defaultValue` shows a Reset pill.

## Visual style — "Tactical Monochrome HUD"
Surfaces `#09090b #111114 #16161a`; text `#f4f4f5 #a1a1aa #52525b`; borders `rgba(255,255,255,.08)`. Monochrome/silver accent; emerald/amber/cyan only for status dots.
Cards: L-shaped corner brackets (TL + BR, 8–10px), glass blur, faint grid bg, cursor-tracking radial spotlight.
Fonts: Inter/Space Grotesk (wide-tracked uppercase headers), JetBrains Mono for numbers.
Motion: splash logo reveal w/ shimmer+scanline → crossfade; sidebar `layoutId` indicator (spring 380/30); page slide+fade+blur(6→0); `staggerChildren .04`; spring toggles w/ ripple + OFF/ON badge; rolling counters; toast stack w/ progress bar. Settings toggle: Reduce Motion / pause FX while gaming.
Frameless window w/ custom titlebar. Footer: `MISERY v1.0.0`, `© 2026 MISERY`, Discord icon.

## Pages
- **Home**: hero (logo, `V1.0.0`, tagline "Input, crosshair, and display calibration in one place.", stats: External Crosshair Off/Active, Active Tweaks count, Uptime HH:MM:SS) + 2-col Shortcuts grid.
- **User**: Discord OAuth2 card (avatar, name, @user, copyable ID, presence dot, Member Since, Account Created, Role, Server+member count, Refresh, Logout); Discord RPC "Using MISERY" (toggle in Settings); Session card; History log w/ filters ALL/TWEAKS/CROSSHAIR/DISPLAY/SYSTEM + Clear.
- **Tweaks**: presets Essential / Complete / Restore; tabs w/ "X MODULES · Y ACTIVE"; 2-col toggle cards.
  - MOUSE: disable accel (MouseSpeed/Threshold1/2=0); MarkC 1:1 SmoothMouseX/YCurve; disable mouse HID power saving.
  - KEYBOARD: disable Filter/Sticky/Toggle Keys; KeyboardDelay=0 & KeyboardSpeed=31; disable keyboard HID power saving.
  - PERFORMANCE: Win32PrioritySeparation=0x26; High/Ultimate power plan; USB selective suspend off; HAGS HwSchMode (reboot badge); disable telemetry tasks; 0.5ms NtSetTimerResolution(5000) reaffirmed, restored on exit; NetworkThrottlingIndex/SystemResponsiveness/GameDVR.
- **Crosshair**: click-through topmost overlay window (`setIgnoreMouseEvents`, transparent, alwaysOnTop 'screen-saver'). Restore + Activate/Deactivate; preview canvas w/ px size + upscale warning; Library (Crosshair 1–9 built-in SVG) + Saved + Upload PNG/SVG/WebP + Save; Geometry sliders (Width%, Lock aspect, Height%, Opacity%, Pos X/Y px) w/ ± steppers + numeric input; Show toggle; global hotkey recorder (default Ctrl+Shift+X); note "To appear in clips, play in Borderless Windowed mode and use Display Capture."
- **Display**: status dot; presets Neutral/Saturated/Warm/Night/High Contrast; + Save Look; sliders Saturation%, Temperature K (6500), Gamma (1.00), Brightness (DDC/CI via dxva2, else "Unavailable — This monitor does not allow software brightness control"). SetDeviceGammaRamp; restore original ramp on exit + Restore Monitor button.
- **Settings**: background (presets + custom png/jpg/webp/gif/mp4/webm, reset/disable), sliders Blur 0–40px, Brightness 0–150%, Opacity 0–100%, Grid toggle+opacity; Launch on startup, Minimize to tray, Discord RPC, Performance Mode.

## Config / build
- `.env`: `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`.
- Persist config + backups as JSON in `app.getPath('userData')`.
- Public releases: ONLY `npm run build:public` (→ `release/public`, no Discord secret/bot token). The normal build bakes .env secrets into the exe: never publish it.
- Commands: `npm install`, `npm run dev`, `npm run build` (→ Windows .exe).
- Tweaks needing admin: request elevation per action; fail gracefully with a toast.

## v1.1 — Aggressive Mode + 3D UI
- Aggressive: `shared/aggressive.ts` (steps/rejected/types), `native-tweaks/aggressive.ps1` (diag, metrics, steps, wu-on/off, `dry` = no-op simulation; one JSON event per line to $Log), `native-tweaks/aggressive.ts` (elevated runner, tails log, files in %LOCALAPPDATA%\MISERY\run because `clean` empties %TEMP%), IPC `agg:run` / `agg:event`, page `pages/Aggressive.tsx`. No backups by design. `localStorage['misery.dry']='1'` → UI test without touching Windows.
- 3D: `gl/bus.ts` (mutable per-frame state), `gl/LiveField.tsx` (GLSL particle terrain behind app; color by bus.mode), `gl/PcRig.tsx` (procedural PC, explodes with Home scroll, parts glow per step via STEP_PART, bloom). Procedural instead of Blender GLB: smaller and per-part emissive control.
- FX: `components/Fx.tsx` (Reveal, Tilt, Magnetic, Cursor, blip sounds via `misery.sounds`, CountUp). Splash = canvas particles assembling cross+logo.
- Cleanup page (`pages/Cleanup.tsx`, `native-tweaks/clean.ps1`, `shared/clean.ts`, run by `runClean` in `aggressive.ts`): scan → select → confirm; permanent, no backups. `Wiper` (C#) never enters riot/valorant/vanguard/claude/misery/.git names nor follows junctions; personal files limited to direct children of the user folders. `misery.dry` works here too.
- Dev testing: `npx electron-vite dev -- --remote-debugging-port=9333 --user-data-dir=<dir>` then CDP screenshots. Fresh PC: npm 11 blocks electron install script; unzip `%LOCALAPPDATA%\electron\Cache\*\electron-v*.zip` into node_modules/electron/dist + path.txt.
