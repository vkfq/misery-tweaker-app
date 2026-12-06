import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/** Tiny atomic JSON store in userData. Used for config and tweak backups. */
export class JsonStore<T extends object> {
  private file: string
  data: T

  constructor(name: string, defaults: T) {
    const dir = app.getPath('userData')
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
    this.file = join(dir, `${name}.json`)
    this.data = defaults
    try {
      if (existsSync(this.file)) this.data = { ...defaults, ...JSON.parse(readFileSync(this.file, 'utf8')) }
    } catch {
      /* corrupt file → keep defaults */
    }
  }

  private timer: NodeJS.Timeout | undefined
  private writing: Promise<void> = Promise.resolve()

  /** Coalesced async write: never blocks the main thread during interactions. */
  saveSoon(delay = 250): void {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = undefined
      const json = JSON.stringify(this.data)
      const tmp = `${this.file}.tmp`
      this.writing = this.writing.then(() => writeFile(tmp, json).then(() => rename(tmp, this.file))).catch(() => {})
    }, delay)
  }

  /** Synchronous write for data that must hit disk before a side effect (tweak backups) and on quit. */
  flush(): void {
    if (this.timer) { clearTimeout(this.timer); this.timer = undefined; this.save() }
  }

  save(): void {
    const tmp = `${this.file}.tmp`
    writeFileSync(tmp, JSON.stringify(this.data))
    renameSync(tmp, this.file)
  }

  set(patch: Partial<T>): T {
    this.data = { ...this.data, ...patch }
    this.saveSoon()
    return this.data
  }
}
