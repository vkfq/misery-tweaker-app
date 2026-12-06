/// <reference types="vite/client" />
import type { MiseryApi } from '../../preload'

declare global {
  interface Window {
    misery: MiseryApi
  }
}
export {}
