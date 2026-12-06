import { app } from 'electron'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)
const TASK = 'MISERY'

/**
 * MISERY runs as administrator, and Windows silently skips elevated apps in the normal
 * "Run at sign-in" list. A scheduled task with "highest privileges" starts it elevated
 * without a UAC prompt. The app is already elevated, so creating the task needs no extra prompt.
 */
export async function setStartup(on: boolean): Promise<void> {
  if (!app.isPackaged) return app.setLoginItemSettings({ openAtLogin: on }) // dev: harmless fallback
  app.setLoginItemSettings({ openAtLogin: false }) // never leave a duplicate Run entry
  if (on) {
    await run('schtasks', ['/Create', '/TN', TASK, '/TR', `"${process.execPath}"`, '/SC', 'ONLOGON', '/RL', 'HIGHEST', '/F'], { windowsHide: true })
  } else {
    await run('schtasks', ['/Delete', '/TN', TASK, '/F'], { windowsHide: true }).catch(() => {}) // already gone is fine
  }
}
