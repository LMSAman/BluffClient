import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import type { GameState } from '../lib/types'
import { rankLabel } from '../lib/cards'
import { conn } from '../lib/connection'
import { sfx, vibrate } from '../lib/fx'
import { SecondsLeft } from './CountdownRing'
import { StickerButton } from './Stickers'

export default function ActionBar({
  state,
  selected,
  shake,
  onThrown,
}: {
  state: GameState
  selected: string[]
  shake: number
  onThrown: () => void
}) {
  const [busy, setBusy] = useState(false)
  const me = state.me!
  const myPlayer = state.players.find((p) => p.seatId === me.seatId)
  const name = (id?: string | null) => state.players.find((p) => p.seatId === id)?.name ?? ''
  const myTurn = state.phase === 'waitingThrow' && state.currentSeatId === me.seatId
  const t = state.lastThrow
  const iThrew = t?.seatId === me.seatId
  // Only the player right after a throw may check it, and only before they pass/throw.
  const canCheck = myTurn && state.canCheck && !!t && !iThrew
  // Everyone else passed on my throw → turn came back to me: throw more of the same rank, or pass to end the round.
  const backToMe = myTurn && state.requiredRank != null && iThrew

  const run = async (method: string, ...args: unknown[]) => {
    setBusy(true)
    const r = await conn()?.invoke(method, ...args)
    setBusy(false)
    return r
  }

  // New round: thrower picks any rank. Default = rank of the first selected card (a "true" claim).
  const openRound = state.requiredRank == null
  const [pickedRank, setPickedRank] = useState<number | null>(null)
  const hand = me.hand
  const firstSelectedRank = hand.find((c) => c.id === selected[0])?.rank ?? null
  const claimRank = openRound ? pickedRank ?? firstSelectedRank : state.requiredRank
  useEffect(() => {
    if (!myTurn || !openRound) setPickedRank(null)
  }, [myTurn, openRound])

  const doThrow = async () => {
    const r = await run('Throw', selected, openRound ? claimRank : null)
    if (r?.ok) {
      sfx.throw()
      vibrate(25)
      setPickedRank(null)
      onThrown()
    }
  }

  let body: React.ReactNode
  if (myPlayer?.finishedPlace) {
    body = <Status>🎉 Tu #{myPlayer.finishedPlace} pe finish! Baaki ka tamasha dekh 🍿</Status>
  } else if (myTurn) {
    const throwLabel =
      selected.length === 0
        ? 'Cards chuno 👇'
        : openRound && claimRank == null
          ? 'Rank chuno ☝️'
          : `Phenko ${selected.length} × ${rankLabel(claimRank!)}`
    body = (
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center justify-between text-xs">
          <span className="whitespace-nowrap font-display text-base font-bold text-amber-300">Teri baari hai bhai!</span>
          <span className="text-slate-300">
            {openRound ? (
              'Naya round, rank bol'
            ) : backToMe ? (
              <>Sabne pass kiya! Aur {rankLabel(state.requiredRank!)} phenko ya pass</>
            ) : (
              <>Ab {rankLabel(state.requiredRank!)} chal raha hai</>
            )}{' '}
            {state.turnEndsAt && <>· <SecondsLeft endsAt={state.turnEndsAt} /></>}
          </span>
        </div>
        {openRound && (
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 13 }, (_, i) => i + 1).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setPickedRank(r)}
                className={`h-8 rounded-lg font-display text-sm font-bold transition active:scale-90 ${
                  claimRank === r ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-slate-200'
                }`}
              >
                {rankLabel(r)}
              </button>
            ))}
          </div>
        )}
        {openRound ? (
          // New round: you must throw, so it's the only button.
          <motion.div key={shake} animate={shake ? { x: [0, -8, 8, -6, 6, 0] } : {}} transition={{ duration: 0.35 }}>
            <button
              className="btn-green w-full whitespace-nowrap text-lg"
              disabled={busy || selected.length === 0 || claimRank == null}
              onClick={doThrow}
            >
              {throwLabel}
            </button>
          </motion.div>
        ) : (
          // Mid-round: Check | Phenko | Pass, one row, equal size. Check is greyed out when there's nothing to check.
          <motion.div
            key={shake}
            className="grid grid-cols-3 gap-2"
            animate={shake ? { x: [0, -8, 8, -6, 6, 0] } : {}}
            transition={{ duration: 0.35 }}
          >
            <TurnButton
              className="btn-red"
              disabled={busy || !canCheck}
              onClick={async () => {
                vibrate(40)
                await run('Check')
              }}
              label="🔍 Check"
              sub={canCheck ? `${name(t!.seatId)}: ${t!.count}×${rankLabel(t!.claimedRank)}` : 'kuch nahi'}
            />
            <TurnButton
              className="btn-green"
              disabled={busy || selected.length === 0}
              onClick={doThrow}
              label="🃏 Phenko"
              sub={selected.length === 0 ? 'cards chuno 👇' : `${selected.length} × ${rankLabel(claimRank!)}`}
            />
            <TurnButton
              className="btn-ghost"
              disabled={busy}
              onClick={() => run('Pass')}
              label="✋ Pass"
              sub={backToMe ? 'pile hatao, naya round' : 'skip karo'}
            />
          </motion.div>
        )}
      </div>
    )
  } else if (state.phase === 'waitingThrow' && state.canCheck && iThrew) {
    body = (
      <Status>
        Dekhte hain&nbsp;<b className="text-white">{name(state.currentSeatId)}</b>&nbsp;check karta hai ya nahi… 😏
      </Status>
    )
  } else if (state.phase === 'dealing') {
    body = <Status>🔀 Pattey baante ja rahe hain… taiyaar ho jao!</Status>
  } else if (state.phase === 'reveal') {
    body = <Status>Cards khul rahe hain… 👀</Status>
  } else {
    body = (
      <Status>
        <b className="text-white">{name(state.currentSeatId)}</b>&nbsp;ki baari…&nbsp;
        {state.requiredRank == null
          ? '(naya round)'
          : state.canCheck
            ? '(check / pass / phenko)'
            : t?.seatId === state.currentSeatId
              ? `(sabne pass kiya, aur ${rankLabel(state.requiredRank)} ya pass)`
              : `(${rankLabel(state.requiredRank)})`}{' '}
        {state.turnEndsAt && <SecondsLeft endsAt={state.turnEndsAt} />}
      </Status>
    )
  }

  return (
    <div className="safe-bottom flex items-end gap-2 border-t border-white/5 bg-slate-950/80 px-3 pt-2 backdrop-blur">
      <StickerButton />
      {body}
    </div>
  )
}

/** Equal-width turn button: big label + small hint line underneath. */
function TurnButton({
  className,
  disabled,
  onClick,
  label,
  sub,
}: {
  className: string
  disabled: boolean
  onClick: () => void
  label: string
  sub: string
}) {
  return (
    <button className={`${className} min-w-0 !flex-col !gap-0 !px-1 !py-1.5`} disabled={disabled} onClick={onClick}>
      <span className="whitespace-nowrap text-base leading-tight">{label}</span>
      <span className="max-w-full truncate font-sans text-[11px] font-semibold leading-tight opacity-80">{sub}</span>
    </button>
  )
}

function Status({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[48px] min-w-0 flex-1 items-center justify-center rounded-2xl bg-white/5 px-3 text-center text-sm text-slate-300">
      <span>{children}</span>
    </div>
  )
}
