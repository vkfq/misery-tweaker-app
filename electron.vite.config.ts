import { resolve } from 'node:path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  // DISCORD_* from .env are baked into the main bundle (main process only, never the renderer).
  const all = loadEnv(mode, process.cwd(), 'DISCORD_')
  // Anything baked in can be extracted: `--mode public` (npm run build:public) ships only the client id, so Rich Presence works and login is off.
  const env = mode === 'public' ? { DISCORD_CLIENT_ID: all.DISCORD_CLIENT_ID } : all
  return {
  main: {
    plugins: [externalizeDepsPlugin()],
    define: { __DISCORD_ENV__: JSON.stringify(env) },
    build: { rollupOptions: { input: { index: resolve('src/main/index.ts') } } }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: { rollupOptions: { input: { index: resolve('src/preload/index.ts') } } }
  },
  renderer: {
    root: 'src/renderer',
    publicDir: resolve('assets'),
    resolve: { alias: { '@': resolve('src/renderer/src') } },
    plugins: [react(), tailwindcss()],
    build: {
      rollupOptions: {
        input: {
          index: resolve('src/renderer/index.html'),
          overlay: resolve('src/renderer/overlay.html')
        }
      }
    }
  }

  }
})
