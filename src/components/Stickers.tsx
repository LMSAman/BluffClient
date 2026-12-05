import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { conn } from '../lib/connection'
import { useGame, type FloatingSticker } from '../store/game'
import type { GameState } from '../lib/types'

const COOLDOWN = 2000
/** Server caps typed messages at Bluff:ChatMaxLength (60) too. */
const CHAT_MAX = 60

/** Preset sticker, or a typed message (stickerId "chat"). Text is rendered as plain text by React. */
const labelFor = (s: { stickerId: string; text?: string | null }, defs: { id: string; emoji: string; text: string }[]) =>
  s.stickerId === 'chat' ? (s.text ? { emoji: '💬', text: s.text } : undefined) : defs.find((d) => d.id === s.stickerId)

export function StickerButton() {
  const defs = useGame((s) => s.stickerDefs)
  const [open, setOpen] = useState(false)
  const [lastSent, setLastSent] = useState(0)
  const [, force] = useState(0)
  const cooling = Date.now() - lastSent < COOLDOWN

  useEffect(() => {
    if (!cooling) return
    const id = window.setTimeout(() => force((x) => x + 1), COOLDOWN - (Date.now() - lastSent) + 20)
    return () => window.clearTimeout(id)
  }, [cooling, lastSent])

  const [text, setText] = useState('')
  const send = async (id: string) => {
    setOpen(false)
    setLastSent(Date.now())
    await conn()?.invoke('SendSticker', id)
  }
  const sendText = async () => {
    const msg = text.trim()
    if (!msg || cooling) return
    setOpen(false)
    setText('')
    setLastSent(Date.now())
    await conn()?.invoke('SendChat', msg)
  }

  return (
    <>
      <button
        className="btn-ghost h-12 w-12 shrink-0 !p-0 text-2xl"
        onClick={() => setOpen(true)}
        disabled={cooling || defs.length === 0}
        aria-label="Stickers"
      >
        😜
      </button>
      {/* Portal to <body>: the action bar uses backdrop-blur, which would trap a "fixed" sheet inside the bar
          (behind the hand of cards). Rendered at the page root it covers the whole screen as intended. */}
      {createPortal(
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 flex items-end bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
            <motion.div
              initial={{ y: 300 }}
              animate={{ y: 0 }}
              exit={{ y: 300 }}
              transition={{ type: 'spring', damping: 26, stiffness: 300 }}
              className="safe-bottom mx-auto w-full max-w-md rounded-t-3xl bg-slate-900 p-4 ring-1 ring-white/10"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-white/20" />
              {/* type your own line */}
              <form
                className="mb-3 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  sendText()
                }}
              >
                <input
                  className="input min-w-0 flex-1 !py-2.5 text-base"
                  placeholder="Kuch bhi likho… 💬"
                  maxLength={CHAT_MAX}
                  enterKeyHint="send"
                  autoComplete="off"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
                <button type="submit" className="btn-primary shrink-0 !px-4 !py-2.5" disabled={!text.trim() || cooling}>
                  Bhejo
                </button>
              </form>
              <div className="grid grid-cols-2 gap-2">
                {defs.map((d) => (
                  <button key={d.id} className="flex items-center gap-2 rounded-2xl bg-white/5 px-3 py-3 text-left text-sm font-semibold active:scale-95" onClick={() => send(d.id)}>
                    <span className="text-2xl">{d.emoji}</span>
                    <span className="leading-tight">{d.text}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>,
      document.body,
      )}
    </>
  )
}

function Bubble({ s, label }: { s: FloatingSticker; label: { emoji: string; text: string } }) {
  const [pos] = useState(() => {
    const el = document.querySelector(`[data-seat="${s.seatId}"]`)
    if (!el) return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const r = el.getBoundingClientRect()
    // Keep the whole bubble (up to 15rem wide) on screen.
    const half = Math.min(125, window.innerWidth / 2 - 8)
    return { x: Math.min(Math.max(r.left + r.width / 2, half + 8), window.innerWidth - half - 8), y: Math.max(r.top + 10, 110) }
  })
  return (
    <motion.div
      className="absolute left-0 top-0"
      initial={{ x: pos.x, y: pos.y, opacity: 0, scale: 0.4 }}
      animate={{ x: pos.x, y: pos.y - 50, opacity: [0, 1, 1, 0], scale: [0.4, 1.15, 1, 1] }}
      transition={{ duration: 3, times: [0, 0.12, 0.8, 1] }}
    >
      <div className="w-max max-w-[15rem] -translate-x-1/2 break-words rounded-2xl bg-white px-3 py-1.5 text-center text-sm font-bold leading-snug text-slate-900 shadow-xl">
        <span className="mr-1 text-xl align-middle">{label.emoji}</span>
        {label.text}
      </div>
    </motion.div>
  )
}

/** Floating sticker above the sender's avatar + a tiny feed. */
export function StickerLayer({ state }: { state: GameState }) {
  const stickers = useGame((s) => s.stickers)
  const defs = useGame((s) => s.stickerDefs)
  const name = (id: string) => (id === state.me?.seatId ? 'Tu' : state.players.find((p) => p.seatId === id)?.name ?? '?')
  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {stickers.map((s) => {
          const d = labelFor(s, defs)
          return d ? <Bubble key={s.key} s={s} label={d} /> : null
        })}
      </div>
      <div className="pointer-events-none fixed right-2 top-14 z-30 flex w-44 flex-col items-end gap-1">
        <AnimatePresence>
          {stickers.slice(-3).map((s) => {
            const d = labelFor(s, defs)
            if (!d) return null
            return (
              <motion.div
                key={s.key}
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 0.9, x: 0 }}
                exit={{ opacity: 0 }}
                className="max-w-full truncate rounded-full bg-slate-800/90 px-2 py-0.5 text-[11px] text-slate-200 ring-1 ring-white/10"
              >
                <b>{name(s.seatId)}:</b> {d.emoji} {d.text}
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </>
  )
}
