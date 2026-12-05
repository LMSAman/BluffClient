import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr'
import { useGame } from '../store/game'
import { clearSession, getSession, saveSession } from './session'
import type { ChallengeResult, GameState, HubResult, JoinResult, StickerEvent, VoiceSignal } from './types'
import { voice } from './voice'
import { sfx, vibrate } from './fx'
import { API_BASE } from './api'

/** Codes the UI handles itself (no toast). */
const SILENT = new Set(['seat_not_found', 'kicked', 'room_expired', 'room_not_found', 'not_joined'])

/**
 * One SignalR connection per room page.
 * - withAutomaticReconnect for short drops, Rejoin after every reconnect (connectionId changes)
 * - after retries run out: manual "Wapas Jodo" + auto-retry every 5 sec
 * - visibilitychange / online → reconnect immediately
 */
export class RoomConnection {
  private conn: HubConnection
  private stopped = false
  private retryTimer: number | undefined
  private reconnecting: Promise<void> | null = null

  constructor(public readonly code: string) {
    this.conn = new HubConnectionBuilder()
      .withUrl(`${API_BASE}/hub/game`)
      .withAutomaticReconnect([0, 1000, 2000, 5000, 10000])
      .configureLogging(import.meta.env.DEV ? LogLevel.Information : LogLevel.Warning)
      .build()
    this.conn.serverTimeoutInMilliseconds = 60_000
    this.conn.keepAliveIntervalInMilliseconds = 15_000

    const store = useGame.getState
    this.conn.on('State', (s: GameState) => {
      store().applyState(s)
      voice.sync(useGame.getState().state ?? s)
    })
    this.conn.on('VoiceSignal', (m: VoiceSignal) => void voice.onSignal(m))
    this.conn.on('Sticker', (s: StickerEvent) => {
      store().pushSticker(s)
      sfx.pop()
    })
    this.conn.on('ChallengeResult', (c: ChallengeResult) => store().setChallenge(c))
    this.conn.on('GameOver', () => {})
    this.conn.on('Replaced', () => {
      store().setFatal('replaced')
      void this.stop()
    })
    this.conn.on('Error', (e: { code: string; message: string }) => {
      if (e.code === 'kicked') {
        clearSession(this.code)
        store().setFatal('kicked')
        void this.stop()
        return
      }
      if (e.code === 'room_expired' || (e.code === 'room_not_found' && getSession(this.code))) {
        clearSession(this.code)
        store().setFatal('expired')
        void this.stop()
        return
      }
      if (SILENT.has(e.code)) return
      store().toast(e.message)
      sfx.error()
      vibrate(80)
    })

    this.conn.onreconnecting(() => store().setStatus('reconnecting'))
    this.conn.onreconnected(() => {
      store().setStatus('connected')
      void this.rejoin().then(() => voice.onReconnected())
    })
    this.conn.onclose(() => {
      if (this.stopped) return
      store().setStatus('disconnected')
      this.scheduleRetry()
    })

    window.addEventListener('online', this.wake)
    document.addEventListener('visibilitychange', this.wake)
  }

  private wake = () => {
    if (document.visibilityState === 'visible' && this.conn.state === HubConnectionState.Disconnected) void this.reconnectNow()
  }

  private scheduleRetry() {
    window.clearTimeout(this.retryTimer)
    if (this.stopped) return
    this.retryTimer = window.setTimeout(() => void this.reconnectNow(), 5000)
  }

  async start() {
    this.stopped = false
    if (this.conn.state === HubConnectionState.Connected) return
    if (this.conn.state !== HubConnectionState.Disconnected) {
      await this.waitConnected()
      return
    }
    useGame.getState().setStatus('connecting')
    await this.conn.start()
    useGame.getState().setStatus('connected')
  }

  private async waitConnected() {
    for (let i = 0; i < 100 && this.conn.state !== HubConnectionState.Connected; i++) await new Promise((r) => setTimeout(r, 100))
  }

  /** Manual "Wapas Jodo" + auto retry path. */
  reconnectNow(): Promise<void> {
    if (this.reconnecting) return this.reconnecting
    this.reconnecting = (async () => {
      window.clearTimeout(this.retryTimer)
      try {
        if (this.conn.state === HubConnectionState.Disconnected) {
          useGame.getState().setStatus('reconnecting')
          await this.conn.start()
        }
        useGame.getState().setStatus('connected')
        await this.rejoin()
        voice.onReconnected()
      } catch {
        useGame.getState().setStatus('disconnected')
        this.scheduleRetry()
      } finally {
        this.reconnecting = null
      }
    })()
    return this.reconnecting
  }

  /** Re-claims the seat with the stored playerKey. No-op if we never joined. */
  async rejoin(): Promise<JoinResult | null> {
    const s = getSession(this.code)
    if (!s) return null
    const r = await this.conn.invoke<JoinResult>('Rejoin', this.code, s.playerKey)
    if (!r.ok && (r.code === 'seat_not_found' || r.code === 'room_not_found')) clearSession(this.code)
    if (!r.ok && r.code === 'room_not_found') useGame.getState().setFatal('expired')
    return r
  }

  async join(name: string): Promise<JoinResult> {
    await this.start()
    const r = await this.conn.invoke<JoinResult>('JoinRoom', this.code, name)
    if (r.ok && r.seatId && r.playerKey) saveSession(this.code, { seatId: r.seatId, playerKey: r.playerKey, name })
    return r
  }

  async invoke(method: string, ...args: unknown[]): Promise<HubResult> {
    if (this.conn.state !== HubConnectionState.Connected) {
      useGame.getState().toast('Connection nahi hai, ruk ja thoda…')
      return { ok: false, code: 'offline' }
    }
    try {
      return await this.conn.invoke<HubResult>(method, ...args)
    } catch {
      useGame.getState().toast('Kuch gadbad ho gayi, dobara try kar')
      return { ok: false, code: 'invoke_failed' }
    }
  }

  /** Fire-and-forget call with no toasts (voice signalling: a lost message is retried by the link rebuild). */
  async invokeQuiet(method: string, ...args: unknown[]): Promise<HubResult> {
    if (this.conn.state !== HubConnectionState.Connected) return { ok: false, code: 'offline' }
    try {
      return await this.conn.invoke<HubResult>(method, ...args)
    } catch {
      return { ok: false, code: 'invoke_failed' }
    }
  }

  async stop() {
    voice.teardown()
    this.stopped = true
    window.clearTimeout(this.retryTimer)
    await this.conn.stop().catch(() => {})
  }

  dispose() {
    window.removeEventListener('online', this.wake)
    document.removeEventListener('visibilitychange', this.wake)
    void this.stop()
  }
}

let current: RoomConnection | null = null

export function connectionFor(code: string): RoomConnection {
  if (current?.code !== code) {
    current?.dispose()
    current = new RoomConnection(code)
  }
  return current
}

export function disposeConnection() {
  current?.dispose()
  current = null
}

export const conn = () => current
