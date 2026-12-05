import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import confetti from 'canvas-confetti'
import type { GameState } from '../lib/types'
import { conn } from '../lib/connection'
import { clearSession } from '../lib/session'
import { sfx, vibrate } from '../lib/fx'
import Avatar from './Avatar'
import EventLog from './EventLog'
import { RematchPanel } from './RematchVote'
import { VoiceControls } from './Voice'

const medal = (p: number) => ['🥇', '🥈', '🥉'][p - 1] ?? `#${p}`

export default function GameOver({ state, onLeft }: { state: GameState; onLeft: () => void }) {
  const winner = state.standings[0]
  const iWon = winner?.seatId === state.me?.seatId
  const [logOpen, setLogOpen] = useState(false)

  useEffect(() => {
    sfx.win()
    vibrate(iWon ? [100, 50, 100, 50, 300] : 80)
    const end = Date.now() + 1800
    const frame = () => {
      confetti({ particleCount: 5, angle: 60, spread: 70, origin: { x: 0, y: 0.7 } })
      confetti({ particleCount: 5, angle: 120, spread: 70, origin: { x: 1, y: 0.7 } })
      if (Date.now() < end) requestAnimationFrame(frame)
    }
    confetti({ particleCount: 120, spread: 90, origin: { y: 0.4 } })
    frame()
  }, [iWon])

  const leave = async () => {
    await conn()?.invoke('LeaveRoom')
    clearSession(state.roomCode)
    onLeft()
  }

  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col gap-5 px-4 py-8">
      <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 160 }} className="text-center">
        <div className="text-7xl">🏆</div>
        <h1 className="mt-2 font-display text-3xl font-extrabold leading-tight text-amber-300">
          {iWon ? 'Tere cards khatam, tu jeet gaya! 🎉' : `${winner?.name ?? 'Koi'} ke cards khatam, jeet gaya! 🎉`}
        </h1>
        {state.standings.length > 1 && (
          <p className="mt-2 text-slate-300">
            😅 Aakhri bacha:{' '}
            <b className="text-rose-300">
              {state.standings[state.standings.length - 1].seatId === state.me?.seatId ? 'Tu' : state.standings[state.standings.length - 1].name}
            </b>{' '}
            haar gaya!
          </p>
        )}
      </motion.div>

      <div className="card-panel p-4">
        <h2 className="mb-3 font-display text-xl font-bold">Leaderboard</h2>
        <ol className="flex flex-col gap-2">
          {state.standings.map((s, i) => (
            <motion.li
              key={s.seatId}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 + i * 0.1 }}
              className={`flex items-center gap-3 rounded-2xl px-3 py-2 ${i === 0 ? 'bg-amber-400/15 ring-1 ring-amber-400/40' : 'bg-white/5'}`}
            >
              <span className="w-8 text-center text-2xl">{medal(s.place)}</span>
              <Avatar seatId={s.seatId} name={s.name} size={36} />
              <span className="min-w-0 flex-1 truncate font-semibold">
                {s.name} {s.seatId === state.me?.seatId && <span className="text-slate-400">(tu)</span>}
              </span>
              <span className="text-sm text-slate-400">{s.cardCount} cards</span>
            </motion.li>
          ))}
        </ol>
      </div>

      <div className="flex flex-col gap-2">
        <RematchPanel state={state} />
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-white/5 px-3 py-2">
          <span className="text-xs text-slate-300">🎙️ Voice chat</span>
          <VoiceControls state={state} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-ghost" onClick={() => setLogOpen(true)}>
            📜 Kya hua
          </button>
          <button className="btn-ghost" onClick={leave}>
            🏠 Nikal
          </button>
        </div>
      </div>
      <EventLog open={logOpen} log={state.log} onClose={() => setLogOpen(false)} />
    </main>
  )
}
