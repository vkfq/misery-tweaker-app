import { connect, type Socket } from 'node:net'
import { randomUUID } from 'node:crypto'

/**
 * Minimal Discord Rich Presence over the local IPC pipe (\\?\pipe\discord-ipc-N).
 * Frame = int32LE opcode + int32LE length + JSON. Op 0 handshake, 1 frame, 2 close.
 */
export interface Activity { details: string; state: string; start: number }

export class DiscordRpc {
  private sock: Socket | null = null
  private ready = false
  private enabled = false
  private activity: Activity | null = null
  private retry: NodeJS.Timeout | null = null
  private buf = Buffer.alloc(0)
  onStatus: (connected: boolean) => void = () => {}

  constructor(private clientId: string) {}

  get connected(): boolean {
    return this.ready
  }

  setEnabled(on: boolean): void {
    this.enabled = on && !!this.clientId
    if (this.enabled) this.connect()
    else this.disconnect()
  }

  setActivity(a: Activity | null): void {
    this.activity = a
    this.push()
  }

  private async connect(): Promise<void> {
    if (this.sock || !this.enabled) return
    for (let i = 0; i < 10; i++) {
      const sock = await new Promise<Socket | null>((res) => {
        const s = connect(`\\\\?\\pipe\\discord-ipc-${i}`)
        s.once('connect', () => res(s))
        s.once('error', () => res(null))
      })
      if (!sock) continue
      this.sock = sock
      sock.on('data', (d: Buffer) => this.onData(d))
      sock.on('close', () => this.onClose())
      sock.on('error', () => {})
      this.send(0, { v: 1, client_id: this.clientId })
      return
    }
    this.scheduleRetry() // Discord isn't running
  }

  private onData(d: Buffer): void {
    this.buf = Buffer.concat([this.buf, d])
    while (this.buf.length >= 8) {
      const op = this.buf.readInt32LE(0)
      const len = this.buf.readInt32LE(4)
      if (this.buf.length < 8 + len) return
      const msg = JSON.parse(this.buf.subarray(8, 8 + len).toString('utf8'))
      this.buf = this.buf.subarray(8 + len)
      if (op === 1 && msg.evt === 'READY') {
        this.ready = true
        this.onStatus(true)
        this.push()
      } else if (op === 2) {
        this.sock?.destroy()
      }
    }
  }

  private onClose(): void {
    const was = this.ready
    this.sock = null
    this.ready = false
    this.buf = Buffer.alloc(0)
    if (was) this.onStatus(false)
    this.scheduleRetry()
  }

  private scheduleRetry(): void {
    if (!this.enabled || this.retry) return
    this.retry = setTimeout(() => {
      this.retry = null
      this.connect()
    }, 15_000)
  }

  private disconnect(): void {
    if (this.retry) clearTimeout(this.retry)
    this.retry = null
    if (this.ready) this.sendActivity(null)
    this.sock?.end()
    this.sock = null
    if (this.ready) this.onStatus(false)
    this.ready = false
  }

  private push(): void {
    if (this.ready) this.sendActivity(this.enabled ? this.activity : null)
  }

  private sendActivity(a: Activity | null): void {
    this.send(1, {
      cmd: 'SET_ACTIVITY',
      nonce: randomUUID(),
      args: {
        pid: process.pid,
        activity: a && {
          details: a.details,
          state: a.state,
          timestamps: { start: a.start },
          assets: { large_image: 'misery', large_text: 'MISERY v1.0.0' },
          instance: false
        }
      }
    })
  }

  private send(op: number, payload: unknown): void {
    if (!this.sock) return
    const json = Buffer.from(JSON.stringify(payload), 'utf8')
    const head = Buffer.alloc(8)
    head.writeInt32LE(op, 0)
    head.writeInt32LE(json.length, 4)
    this.sock.write(Buffer.concat([head, json]))
  }
}
