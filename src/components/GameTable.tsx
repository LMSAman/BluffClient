import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import type { GameState, PlayerT } from '../lib/types'
import { rankLabel, rankWords } from '../lib/cards'
import { conn } from '../lib/connection'
import { clearSession } from '../lib/session'
import { isMuted, setMuted, sfx, vibrate } from '../lib/fx'
import { useMediaQuery, usePrevious } from '../hooks'
import { useGame } from '../store/game'
import Avatar from './Avatar'
import { CardBack } from './PlayingCard'
import CountdownRing from './CountdownRing'
import Hand from './Hand'
import ActionBar from './ActionBar'
import RevealOverlay from './RevealOverlay'
import FlyingCards from './FlyingCards'
import DealOverlay from './DealOverlay'
import { StickerLayer } from './Stickers'
import EventLog from './EventLog'
import { RematchPill } from './RematchVote'
import { useSpeaking, VoiceBadge, VoiceControls } from './Voice'

const medal = (place: number) => ['🥇', '🥈', '🥉'][place - 1] ?? `#${place}`

function Seat({ p, state, compact, isMe = false }: { p: PlayerT; state: GameState; compact: boolean; isMe?: boolean }) {
  const isTurn = state.currentSeatId === p.seatId && state.phase === 'waitingThrow'
  const isThrower = state.canCheck && state.lastThrow?.seatId === p.seatId
  const passed = state.phase === 'waitingThrow' && state.passedTurnSeatIds.includes(p.seatId)
  const speaking = useSpeaking(p.seatId)
  const status = p.finishedPlace
    ? `${medal(p.finishedPlace)} finish`
    : !p.online
      ? 'offline 📴'
      : isThrower
        ? 'phenka 🃏'
        : passed
          ? 'pass ✋'
          : isTurn
            ? 'soch raha…'
            : p.isHost
              ? '👑'
              : ''
  return (
    // My own hand area carries data-seat for me (cards fly there), so my table seat uses data-me-seat.
    <div
      {...(isMe ? { 'data-me-seat': p.seatId } : { 'data-seat': p.seatId })}
      className={`flex flex-col items-center gap-0.5 ${compact ? 'w-[62px]' : 'w-[76px]'}`}
    >
      <div className="relative">
        <Avatar seatId={p.seatId} name={p.name} size={compact ? 36 : 44} online={p.online} glow={isTurn} speaking={speaking} />
        <VoiceBadge inVoice={p.inVoice} muted={p.voiceMuted} className="absolute -left-2 -top-1" />
        <motion.span
          key={p.cardCount}
          initial={{ scale: 1.5 }}
          animate={{ scale: 1 }}
          className="absolute -right-3 -top-1 rounded-full bg-slate-800 px-1.5 text-[11px] font-bold ring-1 ring-white/20"
        >
          {p.cardCount}
        </motion.span>
      </div>
      <div
        className={`max-w-full truncate rounded-full bg-slate-950/75 px-1.5 text-xs font-semibold leading-4 ${isTurn ? 'text-amber-300' : ''}`}
      >
        {isMe ? 'Tu' : p.name}
      </div>
      <div className="h-3 text-[10px] leading-3 text-slate-200 [text-shadow:0_1px_2px_#000]">{status}</div>
    </div>
  )
}

/** Big pulsing banner in the middle of the table when someone throws their last card(s). */
function LastCardAlert({ state }: { state: GameState }) {
  const t = state.lastThrow
  const show = state.canCheck && !!t?.lastCard
  const mine = t?.seatId === state.me?.seatId
  const iDecide = state.currentSeatId === state.me?.seatId
  const name = (id?: string | null) => state.players.find((p) => p.seatId === id)?.name ?? ''
  const who = name(t?.seatId)
  const decider = name(state.currentSeatId)
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key={`last-${t!.seatId}-${state.pile.count}`}
          initial={{ scale: 0.3, opacity: 0, rotate: -6 }}
          animate={{ scale: [1, 1.06, 1], opacity: 1, rotate: 0 }}
          exit={{ scale: 0.5, opacity: 0 }}
          transition={{ scale: { repeat: Infinity, duration: 1.1 }, default: { type: 'spring', stiffness: 260, damping: 14 } }}
          className="max-w-[14rem] rounded-2xl bg-rose-600 px-3 py-1.5 text-center text-white shadow-xl shadow-rose-600/40 ring-2 ring-white/70"
          role="alert"
        >
          <div className="font-display text-base font-extrabold leading-tight">
            🚨 {mine ? 'Tera' : `${who} ka`} LAST CARD!
          </div>
          <div className="text-xs font-semibold text-rose-100">
            {mine
              ? `Dua kar ${decider} check na kare 🙏`
              : iDecide
                ? 'Bluff ho sakta hai… Check karo! 🤥'
                : `Bluff ho sakta hai… ${decider} check karega? 👀`}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Diameter (px, before scaling) of the ring at the exact middle of the table. */
const RING = 124

/**
 * Middle of the table. The pile sits exactly at the table's centre with the turn timer ring around it;
 * everything else (rank badge, caption, last-card alert) is positioned around that fixed-size ring, so
 * long names or the alert can never push the pile/timer off centre.
 */
function TableCenter({ state }: { state: GameState }) {
  const name = (id?: string | null) => state.players.find((p) => p.seatId === id)?.name ?? ''
  const t = state.lastThrow
  // The last throw stays on show while the next player decides whether to check it.
  const showClaim = !!(state.canCheck && t)
  const stack = Math.min(state.pile.count, 6)
  const timer = state.phase === 'waitingThrow' && state.turnEndsAt && state.settings.turnTimerSec > 0 ? state.turnEndsAt : null

  // The shuffle/deal animation (DealOverlay) owns the middle of the table while dealing.
  if (state.phase === 'dealing') return <div style={{ width: RING, height: RING }} />

  const badge = showClaim
    ? { key: `claim-${state.pile.count}`, main: rankLabel(t!.claimedRank), sub: `×${t!.count}`, cls: 'bg-amber-400 text-slate-900' }
    : state.requiredRank == null
      ? { key: 'new-round', main: '?', sub: 'naya', cls: 'border-2 border-dashed border-amber-300 bg-slate-900/85 text-amber-300' }
      : { key: `rank-${state.requiredRank}`, main: rankLabel(state.requiredRank), sub: 'chal raha', cls: 'bg-amber-400 text-slate-900' }

  const caption = showClaim
    ? `${t!.seatId === state.me?.seatId ? 'Tera' : `${name(t!.seatId)} ka`} claim: ${rankWords(t!.count, t!.claimedRank)}`
    : state.requiredRank == null
      ? state.currentSeatId === state.me?.seatId
        ? 'Naya round: tu koi bhi rank chun'
        : `Naya round: ${name(state.currentSeatId)} rank chunega`
      : `Ab ${rankLabel(state.requiredRank)} chal raha hai`

  return (
    <div className="relative" style={{ width: RING, height: RING }}>
      {/* last-card alert floats above the ring */}
      <div className="absolute bottom-full left-1/2 mb-2 flex w-[15rem] -translate-x-1/2 justify-center">
        <LastCardAlert state={state} />
      </div>

      {/* timer ring (or a calm static ring when there's no turn timer) */}
      {timer ? (
        <div className="absolute inset-0">
          <CountdownRing endsAt={timer} totalMs={state.settings.turnTimerSec * 1000} size={RING} stroke={7}>
            <span />
          </CountdownRing>
        </div>
      ) : (
        <div className={`absolute inset-0 rounded-full ring-[5px] ${showClaim ? 'ring-amber-400/70' : 'ring-white/10'}`} />
      )}

      {/* the pile, dead centre */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div data-pile className="relative h-[5.2rem] w-[3.6rem]">
          {stack === 0 ? (
            <div className="absolute inset-0 flex items-center justify-center rounded-lg border-2 border-dashed border-white/25 text-[10px] text-slate-400">
              khaali
            </div>
          ) : (
            Array.from({ length: stack }).map((_, i) => (
              <div key={i} className="absolute inset-0" style={{ transform: `rotate(${((i * 37) % 21) - 10}deg) translate(${i}px, ${-i}px)` }}>
                <CardBack size="md" />
              </div>
            ))
          )}
        </div>
      </div>

      {/* claimed / running rank, pinned to the ring's top-right */}
      <AnimatePresence mode="wait">
        <motion.div
          key={badge.key}
          initial={{ scale: 0.4, opacity: 0, rotate: -12 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          exit={{ scale: 0.4, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 18 }}
          className={`absolute -right-3 -top-2 flex h-[3.4rem] w-[3.4rem] flex-col items-center justify-center rounded-full shadow-lg shadow-black/40 ring-2 ring-white/80 ${badge.cls}`}
        >
          <span className="font-display text-2xl font-extrabold leading-none">{badge.main}</span>
          <span className="text-[9px] font-bold leading-none opacity-80">{badge.sub}</span>
        </motion.div>
      </AnimatePresence>

      {/* caption + pile size under the ring */}
      <div className="absolute left-1/2 top-full mt-1.5 w-[12rem] -translate-x-1/2 text-center text-xs leading-tight text-slate-200 [text-shadow:0_1px_2px_#000]">
        <div className="truncate">{caption}</div>
        <div className="text-[11px] text-slate-300">
          Pile: <b className="text-white">{state.pile.count}</b>
        </div>
      </div>
    </div>
  )
}

/**
 * Oval casino table: wooden rim, green felt, every player (me included, at the bottom) spaced evenly
 * around it in turn order, clockwise. Portrait phones get a tall oval, wide screens a wide one.
 */
function CasinoTable({ state, seats, meSeatId, compact }: { state: GameState; seats: PlayerT[]; meSeatId: string; compact: boolean }) {
  const n = seats.length
  // Shrink/grow the middle with the table, so it fits between the seats on every screen size.
  const boxRef = useRef<HTMLDivElement>(null)
  const [k, setK] = useState(1)
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const fit = () => {
      const { width, height } = el.getBoundingClientRect()
      setK(Math.max(0.55, Math.min(1.25, width / 380, height / 400)))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={boxRef} className="relative min-h-[16rem] flex-1">
      {/* wooden rail */}
      <div
        className="absolute inset-x-[6%] inset-y-[5%] rounded-[50%] p-[9px]"
        style={{
          background: 'linear-gradient(150deg, #8a5426 0%, #5a3313 38%, #3f230c 62%, #7a4a1f 100%)',
          boxShadow: '0 18px 40px rgba(0,0,0,.6), inset 0 2px 5px rgba(255,255,255,.22), inset 0 -3px 6px rgba(0,0,0,.45)',
        }}
      >
        {/* felt */}
        <div
          className="relative h-full w-full overflow-hidden rounded-[50%]"
          style={{
            background: 'radial-gradient(ellipse at 50% 45%, #1d7a5a 0%, #135c45 45%, #0d3f31 80%, #0a3026 100%)',
            boxShadow: 'inset 0 0 45px rgba(0,0,0,.7)',
          }}
        >
          <div className="absolute inset-[9px] rounded-[50%] border-2 border-amber-300/25" />
          <div className="absolute inset-x-0 top-[13%] text-center font-display text-[11px] font-extrabold uppercase tracking-[0.5em] text-amber-200/15">
            Bluff
          </div>
        </div>
      </div>

      {seats.map((p, i) => {
        // Start at the bottom (me) and go clockwise on screen: bottom → left → top → right.
        const a = Math.PI / 2 + (i / n) * Math.PI * 2
        return (
          <div
            key={p.seatId}
            className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${50 + 40 * Math.cos(a)}%`, top: `${50 + 41 * Math.sin(a)}%` }}
          >
            <Seat p={p} state={state} compact={compact} isMe={p.seatId === meSeatId} />
          </div>
        )
      })}

      {/* voice chat dock in the empty top-left corner outside the oval */}
      <div className="absolute left-1 top-1 z-20">
        <VoiceControls state={state} layout="column" />
      </div>

      {/* exact centre of the oval (same box the seats are laid out in) */}
      <div data-table-center className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-1/2" style={{ transform: `translate(-50%, -50%) scale(${k})` }}>
          <TableCenter state={state} />
        </div>
      </div>
    </div>
  )
}

export default function GameTable({ state }: { state: GameState }) {
  const nav = useNavigate()
  const toast = useGame((s) => s.toast)
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const [selected, setSelected] = useState<string[]>([])
  const [shake, setShake] = useState(0)
  const [muted, setMutedState] = useState(isMuted())
  const [logOpen, setLogOpen] = useState(false)

  const me = state.me!
  const hand = me.hand
  const max = state.settings.maxCardsPerTurn
  const myTurn = state.phase === 'waitingThrow' && state.currentSeatId === me.seatId

  // Everyone in turn order, starting with me (I sit at the bottom of the table).
  const seats = useMemo(() => {
    const i = Math.max(state.players.findIndex((p) => p.seatId === me.seatId), 0)
    return [...state.players.slice(i), ...state.players.slice(0, i)]
  }, [state.players, me.seatId])
  const dealing = state.phase === 'dealing'

  // Drop selections for cards that are no longer in hand.
  useEffect(() => {
    setSelected((sel) => sel.filter((id) => hand.some((c) => c.id === id)))
  }, [hand])

  // Sounds + haptics on transitions.
  const prev = usePrevious(state)
  useEffect(() => {
    if (!prev || prev.gameNumber !== state.gameNumber) return
    const wasMyTurn = prev.phase === 'waitingThrow' && prev.currentSeatId === me.seatId
    if (myTurn && !wasMyTurn) {
      sfx.turn()
      vibrate([60, 40, 60])
    }
    const newThrow = state.canCheck && !!state.lastThrow && state.pile.count > prev.pile.count
    if (newThrow && state.lastThrow?.seatId !== me.seatId) {
      sfx.throw()
      if (state.lastThrow?.lastCard) {
        window.setTimeout(() => sfx.check(), 250)
        vibrate([120, 60, 120, 60, 120])
      } else vibrate(30)
    }
    if (state.phase === 'reveal' && prev.phase !== 'reveal' && state.reveal) {
      const r = state.reveal
      sfx.check()
      window.setTimeout(() => (r.wasBluff ? sfx.bluff() : sfx.truth()), 1000)
      if (r.loserSeatId === me.seatId) window.setTimeout(() => vibrate([200, 80, 200]), 1000)
    }
  }, [state, prev, myTurn, me.seatId])

  const toggle = (id: string) => {
    if (selected.includes(id)) return setSelected(selected.filter((x) => x !== id))
    if (selected.length >= max) {
      setShake((s) => s + 1)
      toast(`Ek baari me max ${max} cards bhai`)
      vibrate(120)
      return
    }
    sfx.tap()
    setSelected([...selected, id])
  }

  const pickRight = () => {
    if (state.requiredRank == null) return
    const right = hand.filter((c) => c.rank === state.requiredRank).slice(0, max).map((c) => c.id)
    if (right.length === 0) toast('Tere paas ek bhi nahi hai… ab bluff hi sahara 😏', 'info')
    setSelected(right)
  }

  const leave = async () => {
    if (!window.confirm('Game chhod ke jaana hai? Tere saare cards pile me chale jayenge.')) return
    await conn()?.invoke('LeaveRoom')
    clearSession(state.roomCode)
    nav('/')
  }

  const myPlayer = state.players.find((p) => p.seatId === me.seatId)
  const compact = !isDesktop && seats.length > 6

  return (
    <div className="mx-auto flex h-[100dvh] max-w-5xl flex-col overflow-hidden">
      {/* top bar */}
      <header className="flex items-center gap-2 px-3 pt-2">
        <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-xs tracking-widest text-slate-300">{state.roomCode}</span>
        <button className="truncate rounded-full bg-white/5 px-3 py-1 text-left text-xs text-slate-300" style={{ flex: '1 1 0', minWidth: 0 }} onClick={() => setLogOpen((o) => !o)}>
          📜 {state.log[state.log.length - 1] ?? ''}
        </button>
        <button
          className="h-8 w-8 rounded-full bg-white/10 text-sm"
          onClick={() => {
            setMuted(!muted)
            setMutedState(!muted)
          }}
          aria-label={muted ? 'Unmute' : 'Mute'}
        >
          {muted ? '🔇' : '🔊'}
        </button>
        <RematchPill state={state} />
        <button className="h-8 w-8 rounded-full bg-white/10 text-sm" onClick={leave} aria-label="Game chhodo">
          🚪
        </button>
      </header>
      <EventLog open={logOpen} log={state.log} onClose={() => setLogOpen(false)} />

      <CasinoTable state={state} seats={seats} meSeatId={me.seatId} compact={compact} />

      {/* my hand: hidden while the cards are being dealt, then slides in */}
      <motion.div
        className="relative"
        initial={false}
        animate={dealing ? { opacity: 0, y: 40 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      >
        <div className="flex items-center justify-between gap-2 px-3 text-xs text-slate-400">
          <span>
            Tere cards: <b className="text-white">{hand.length}</b>
            {myPlayer?.extraCard && <span className="ml-1 text-amber-300">(+1 extra mila)</span>}
          </span>
          {myTurn && (
            <div className="flex gap-2">
              {selected.length > 0 && (
                <button className="rounded-full bg-white/10 px-3 py-1 font-semibold text-slate-200" onClick={() => setSelected([])}>
                  Clear
                </button>
              )}
              {state.requiredRank != null && (
                <button className="rounded-full bg-amber-400/15 px-3 py-1 font-semibold text-amber-300" onClick={pickRight}>
                  ✨ Sahi wale {rankLabel(state.requiredRank)} chuno
                </button>
              )}
            </div>
          )}
        </div>
        <Hand cards={hand} selected={selected} onToggle={toggle} seatId={me.seatId} disabled={!!myPlayer?.finishedPlace} />
      </motion.div>

      <ActionBar state={state} selected={selected} shake={shake} onThrown={() => setSelected([])} />

      <FlyingCards state={state} />
      <DealOverlay state={state} />
      <RevealOverlay state={state} />
      <StickerLayer state={state} />
    </div>
  )
}
