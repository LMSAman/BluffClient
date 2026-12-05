import { create } from 'zustand'
import type { ChallengeResult, GameState, StickerDef, StickerEvent } from '../lib/types'

export type ConnStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected'
export type Fatal = null | 'expired' | 'kicked' | 'replaced' | 'left'

export interface Toast {
  id: number
  text: string
  kind: 'error' | 'info'
}

export interface FloatingSticker extends StickerEvent {
  key: number
}

interface GameStore {
  code: string | null
  status: ConnStatus
  state: GameState | null
  /** serverTime - Date.now() at last snapshot, to correct countdowns for clock skew. */
  skew: number
  toasts: Toast[]
  stickers: FloatingSticker[]
  stickerDefs: StickerDef[]
  lastChallenge: ChallengeResult | null
  fatal: Fatal

  reset: (code: string) => void
  setStatus: (s: ConnStatus) => void
  applyState: (s: GameState) => void
  toast: (text: string, kind?: Toast['kind']) => void
  dropToast: (id: number) => void
  pushSticker: (s: StickerEvent) => void
  dropSticker: (key: number) => void
  setStickerDefs: (d: StickerDef[]) => void
  setChallenge: (c: ChallengeResult) => void
  setFatal: (f: Fatal) => void
}

let seq = 1

export const useGame = create<GameStore>()((set, get) => ({
  code: null,
  status: 'idle',
  state: null,
  skew: 0,
  toasts: [],
  stickers: [],
  stickerDefs: [],
  lastChallenge: null,
  fatal: null,

  reset: (code) => set({ code, state: null, status: 'idle', fatal: null, lastChallenge: null, stickers: [] }),
  setStatus: (status) => set({ status }),
  applyState: (s) => {
    const cur = get().state
    // Server is the truth; ignore anything older than what we already show.
    if (cur && cur.roomCode === s.roomCode && s.version <= cur.version) return
    set({ state: s, skew: s.serverTime - Date.now() })
  },
  toast: (text, kind = 'error') => {
    const id = seq++
    set((st) => ({ toasts: [...st.toasts.slice(-2), { id, text, kind }] }))
    setTimeout(() => get().dropToast(id), 3200)
  },
  dropToast: (id) => set((st) => ({ toasts: st.toasts.filter((t) => t.id !== id) })),
  pushSticker: (s) => {
    const key = seq++
    set((st) => ({ stickers: [...st.stickers.slice(-7), { ...s, key }] }))
    setTimeout(() => get().dropSticker(key), 4000)
  },
  dropSticker: (key) => set((st) => ({ stickers: st.stickers.filter((x) => x.key !== key) })),
  setStickerDefs: (stickerDefs) => set({ stickerDefs }),
  setChallenge: (lastChallenge) => set({ lastChallenge }),
  setFatal: (fatal) => set({ fatal }),
}))

/** Server-corrected "now" in ms. */
export const serverNow = () => Date.now() + useGame.getState().skew
