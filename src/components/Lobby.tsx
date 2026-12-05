import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { QRCodeSVG } from 'qrcode.react'
import type { GameState } from '../lib/types'
import { inviteLink } from '../lib/api'
import { conn } from '../lib/connection'
import { clearSession } from '../lib/session'
import { useGame } from '../store/game'
import Avatar from './Avatar'
import { suggestDecks } from '../lib/cards'
import { winnersLabel } from '../lib/winners'
import { useVoice } from '../lib/voice'
import { VoiceBadge, VoiceControls } from './Voice'

export default function Lobby({ state, onLeft }: { state: GameState; onLeft: () => void }) {
  const link = inviteLink(state.roomCode)
  const isHost = !!state.me?.isHost
  const [showQr, setShowQr] = useState(false)
  const [busy, setBusy] = useState(false)
  const toast = useGame((s) => s.toast)
  const speaking = useVoice((v) => v.speaking)
  const count = state.players.length
  const canStart = count >= 3
  const s = state.settings

  const share = async () => {
    const text = `🃏 Bluff khelne aaja! Jhooth pakdo, cards khatam karo.\nRoom: ${state.roomCode}\n${link}`
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Bluff', text, url: link })
        return
      } catch {
        /* cancelled → fall back to WhatsApp */
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
  }

  const whatsapp = () => {
    const text = `🃏 Bluff khelne aaja! Jhooth pakdo, cards khatam karo.\nRoom: ${state.roomCode}\n${link}`
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      toast('Link copy ho gaya 📋', 'info')
    } catch {
      toast('Copy nahi hua, link khud select kar lo')
    }
  }

  const start = async () => {
    setBusy(true)
    await conn()?.invoke('StartGame')
    setBusy(false)
  }

  const leave = async () => {
    await conn()?.invoke('LeaveRoom')
    clearSession(state.roomCode)
    onLeft()
  }

  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col gap-4 px-4 pb-28 pt-6">
      <div className="text-center">
        <p className="text-sm uppercase tracking-widest text-slate-400">Room code</p>
        <h1 className="font-display text-5xl font-extrabold tracking-[0.2em] text-amber-300">{state.roomCode}</h1>
      </div>

      <div className="card-panel flex flex-col gap-3 p-4">
        <button onClick={copy} className="truncate rounded-xl bg-slate-800 px-3 py-2 text-left font-mono text-sm text-slate-300" title="Copy link">
          🔗 {link}
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn !bg-[#25D366] text-base text-slate-950" onClick={whatsapp}>
            WhatsApp pe Share Karo
          </button>
          <button className="btn-ghost text-base" onClick={() => setShowQr((v) => !v)}>
            {showQr ? 'QR band karo' : '📷 QR dikhao'}
          </button>
        </div>
        {'share' in navigator && (
          <button className="btn-ghost text-base" onClick={share}>
            📤 Aur jagah share karo
          </button>
        )}
        <AnimatePresence>
          {showQr && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="flex justify-center overflow-hidden"
            >
              <div className="rounded-2xl bg-white p-3">
                <QRCodeSVG value={link} size={180} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="card-panel p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">
            Players <span className="text-slate-400">{count}/{s.maxPlayers}</span>
          </h2>
          {!canStart && <span className="text-xs text-slate-400">Kam se kam 3 chahiye</span>}
        </div>
        <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl bg-white/5 px-3 py-2">
          <span className="text-xs text-slate-300">Game se pehle gappe? Voice chat join karo</span>
          <VoiceControls state={state} />
        </div>
        <ul className="flex flex-col gap-2">
          <AnimatePresence initial={false}>
            {state.players.map((p) => (
              <motion.li
                key={p.seatId}
                layout
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="flex items-center gap-3 rounded-2xl bg-white/5 px-3 py-2"
              >
                <div className="relative">
                  <Avatar seatId={p.seatId} name={p.name} size={40} online={p.online} speaking={!!speaking[p.seatId]} />
                  <VoiceBadge inVoice={p.inVoice} muted={p.voiceMuted} className="absolute -left-1.5 -top-1" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">
                    {p.name} {p.seatId === state.me?.seatId && <span className="text-slate-400">(tu)</span>}
                  </div>
                  <div className="text-xs text-slate-400">
                    {p.isHost && '👑 Host · '}
                    {p.online ? <span className="text-emerald-400">online</span> : <span>offline</span>}
                  </div>
                </div>
                {isHost && p.seatId !== state.me?.seatId && (
                  <button className="rounded-xl bg-rose-500/15 px-3 py-2 text-sm font-semibold text-rose-300" onClick={() => conn()?.invoke('Kick', p.seatId)}>
                    Kick
                  </button>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </div>

      <div className="card-panel grid grid-cols-2 gap-2 p-4 text-sm text-slate-300">
        <div>🂠 Decks: <b className="text-white">{s.decks}</b>{s.decks < suggestDecks(count) && <span className="text-amber-300"> (kam hai?)</span>}</div>
        <div>✋ Max/turn: <b className="text-white">{s.maxCardsPerTurn}</b></div>
        <div>⌛ Turn timer: <b className="text-white">{s.turnTimerSec ? `${s.turnTimerSec}s` : 'Off'}</b></div>
        <div className="col-span-2">🏅 Winners: <b className="text-white">{winnersLabel(s.winnerPlaces, count >= 3 ? count : undefined)}</b></div>
      </div>

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-slate-950 via-slate-950/95 to-transparent px-4 pt-6">
        <div className="mx-auto flex max-w-md gap-2">
          <button className="btn-ghost" onClick={leave}>
            Nikal
          </button>
          {isHost ? (
            <button className="btn-primary flex-1 text-xl" disabled={!canStart || busy} onClick={start}>
              {canStart ? '🃏 Game Shuru Karo' : `Aur ${3 - count} chahiye…`}
            </button>
          ) : (
            <div className="flex flex-1 items-center justify-center rounded-2xl bg-white/5 px-3 text-center text-sm text-slate-300">
              Host ke start karne ka wait karo ⏳
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
