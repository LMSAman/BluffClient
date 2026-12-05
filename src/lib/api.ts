import type { AppConfig, CreateSettings, RoomInfo } from './types'

/**
 * Backend origin. Empty (default) = same origin: backend serves the frontend, or the Vite proxy in dev.
 * Set VITE_API_BASE at build time when the frontend is hosted on another domain than the backend.
 */
export const API_BASE = (import.meta.env.VITE_API_BASE ?? '').trim().replace(/\/+$/, '')

export async function getConfig(): Promise<AppConfig> {
  const r = await fetch(`${API_BASE}/api/config`)
  if (!r.ok) throw new Error('config')
  return r.json()
}

export async function getRoom(code: string): Promise<RoomInfo> {
  const r = await fetch(`${API_BASE}/api/rooms/${encodeURIComponent(code)}`)
  if (!r.ok) throw new Error('Server se baat nahi ho pa rahi')
  return r.json()
}

export async function createRoom(hostName: string, settings: CreateSettings) {
  const r = await fetch(`${API_BASE}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hostName, settings }),
  })
  if (r.status === 429) throw new Error('Bahut saare games bana diye, 1 min ruk ke try karo 🙏')
  const body = await r.json().catch(() => null)
  if (!r.ok) throw new Error(body?.message ?? 'Game nahi ban paya, dobara try karo')
  return body as { code: string; seatId: string; playerKey: string }
}

export const inviteLink = (code: string) => `${window.location.origin}/r/${code}`

/** Fresh ICE servers (STUN + TURN with short-lived credentials). Null if the server can't be reached. */
export async function getIce(): Promise<RTCIceServer[] | null> {
  try {
    const r = await fetch(`${API_BASE}/api/ice`, { cache: 'no-store' })
    if (!r.ok) return null
    return ((await r.json()) as { iceServers?: RTCIceServer[] }).iceServers ?? null
  } catch {
    return null
  }
}
