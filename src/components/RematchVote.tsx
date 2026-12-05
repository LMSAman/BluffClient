import type { GameState } from '../lib/types'
import { conn } from '../lib/connection'
import { sfx } from '../lib/fx'

/** Who voted / who's still missing for a new match. Every seated player must vote. */
export function useRematchVotes(state: GameState) {
  const votes = state.rematchVotes ?? []
  const iVoted = !!state.me && votes.includes(state.me.seatId)
  const total = state.players.length
  const pending = state.players.filter((p) => !votes.includes(p.seatId))
  const toggle = () => {
    sfx.tap()
    return conn()?.invoke('Rematch')
  }
  return { votes, iVoted, total, pending, toggle }
}

/** Small top-bar pill during the game. Lights up as soon as anyone has voted, so the rest notice. */
export function RematchPill({ state }: { state: GameState }) {
  const { votes, iVoted, total, toggle } = useRematchVotes(state)
  const onClick = () => {
    if (!iVoted && !window.confirm('Naye match ke liye vote karna hai? Sab vote karenge tabhi naya match shuru hoga.')) return
    toggle()
  }
  return (
    <button
      className={`h-8 shrink-0 rounded-full px-2 text-xs font-bold ${
        iVoted ? 'bg-emerald-500/80 text-white' : votes.length > 0 ? 'animate-pulse bg-amber-400 text-slate-900' : 'bg-white/10 text-slate-200'
      }`}
      onClick={onClick}
      aria-label="Naye match ka vote"
      title={iVoted ? 'Tera vote diya hua hai, dabao to wapas' : 'Naye match ke liye vote karo'}
    >
      🔁 {votes.length > 0 ? `${votes.length}/${total}` : 'Naya'}
    </button>
  )
}

/** Big vote block on the game-over screen. */
export function RematchPanel({ state }: { state: GameState }) {
  const { votes, iVoted, total, pending, toggle } = useRematchVotes(state)
  return (
    <div className="flex flex-col gap-2">
      <button className={`${iVoted ? 'btn-ghost' : 'btn-primary'} w-full text-xl`} onClick={toggle}>
        {iVoted ? `✅ Vote diya (${votes.length}/${total}) · wapas lo` : `🔁 Naya match, vote do (${votes.length}/${total})`}
      </button>
      <div className="rounded-2xl bg-white/5 p-3 text-center text-sm text-slate-300">
        {pending.length === 0
          ? 'Sabne vote diya, naya match aa raha hai…'
          : <>Sabka vote chahiye. Baaki: <b className="text-white">{pending.map((p) => (p.seatId === state.me?.seatId ? 'Tu' : p.name)).join(', ')}</b></>}
      </div>
    </div>
  )
}
