import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import type { GameState } from '../lib/types'
import { sfx } from '../lib/fx'
import { CardBack } from './PlayingCard'

interface Pt {
  x: number
  y: number
}
interface Plan {
  key: string
  center: Pt
  shuffleMs: number
  dealMs: number
  /** One entry per card flying out, in deal order (round-robin over the seats). */
  cards: { to: Pt; delay: number; spin: number }[]
}

const centerOf = (el: Element | null): Pt | null => {
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

const HALF = 5 // cards in each half of the deck while shuffling

/**
 * Plays while the server is in the 'dealing' phase: the deck riffle-shuffles in the middle of the table,
 * then cards fly round-robin to every seat (mine go into my hand area). Purely cosmetic: the real hands
 * are already dealt by the server. Timed to end when the phase does (dealEndsAt), so a late joiner or a
 * refresh mid-deal sees a shorter version.
 */
export default function DealOverlay({ state }: { state: GameState }) {
  const [plan, setPlan] = useState<Plan | null>(null)
  const [stage, setStage] = useState<'shuffle' | 'deal'>('shuffle')
  const dealing = state.phase === 'dealing'
  const key = `${state.roomCode}:${state.gameNumber}`

  useEffect(() => {
    if (!dealing) {
      setPlan(null)
      return
    }
    if (plan?.key === key) return
    // Both values are server-clock, so no clock-skew correction needed.
    const remaining = Math.min((state.dealEndsAt ?? 0) - state.serverTime, 4500)
    if (remaining < 700) return

    // Wait one frame so the table (seats, hand) is laid out before measuring.
    const raf = requestAnimationFrame(() => {
      const center = centerOf(document.querySelector('[data-table-center]'))
      if (!center) return
      const meId = state.me?.seatId
      const targets = state.players
        .map((p) => centerOf(document.querySelector(`[data-seat="${p.seatId}"]`)) ?? (p.seatId === meId ? center : null))
        .filter((p): p is Pt => !!p)
      if (targets.length === 0) return

      const shuffleMs = remaining * 0.38
      const dealMs = remaining * 0.52
      const rounds = targets.length >= 8 ? 3 : 4
      const total = targets.length * rounds
      const flight = 380
      const step = Math.max(dealMs - flight, 200) / total
      const cards = Array.from({ length: total }, (_, k) => ({
        to: targets[k % targets.length],
        delay: shuffleMs + k * step,
        spin: (k % 2 ? 1 : -1) * (300 + ((k * 47) % 120)),
      }))
      setStage('shuffle')
      setPlan({ key, center, shuffleMs, dealMs, cards })
    })
    return () => cancelAnimationFrame(raf)
    // Only (re)plan when a new deal starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealing, key])

  // Sounds + stage label, scheduled from the plan.
  useEffect(() => {
    if (!plan) return
    const timers: number[] = []
    sfx.shuffle(plan.shuffleMs * 0.45)
    timers.push(window.setTimeout(() => sfx.shuffle(plan.shuffleMs * 0.45), plan.shuffleMs * 0.5))
    timers.push(window.setTimeout(() => setStage('deal'), plan.shuffleMs))
    plan.cards.forEach((c, k) => {
      if (k % 2 === 0) timers.push(window.setTimeout(() => sfx.deal(), c.delay))
    })
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [plan])

  if (!dealing || !plan) return null
  const { center } = plan
  const shuffleS = plan.shuffleMs / 1000

  return (
    <div className="pointer-events-none fixed inset-0 z-30">
      {/* the deck: two halves split apart and riffle back together, twice */}
      {[-1, 1].map((side) =>
        Array.from({ length: HALF }).map((_, i) => (
          <motion.div
            key={`deck-${side}-${i}`}
            className="absolute left-0 top-0"
            style={{ zIndex: side < 0 ? i * 2 : i * 2 + 1 }}
            initial={{ x: center.x - 29, y: center.y - 42 - i * 1.5, rotate: 0, opacity: 0, scale: 0.6 }}
            animate={{
              x: [center.x - 29, center.x - 29 + side * 40, center.x - 29, center.x - 29 + side * 40, center.x - 29],
              y: center.y - 42 - i * 1.5,
              rotate: [0, side * 14, 0, side * 14, 0],
              opacity: [0, 1, 1, 1, 1, 1, 0],
              scale: 1,
            }}
            transition={{
              x: { duration: shuffleS, times: [0, 0.22, 0.5, 0.72, 1], delay: (HALF - i) * 0.015, ease: 'easeInOut' },
              rotate: { duration: shuffleS, times: [0, 0.22, 0.5, 0.72, 1], delay: (HALF - i) * 0.015, ease: 'easeInOut' },
              opacity: {
                duration: (plan.shuffleMs + plan.dealMs) / 1000,
                times: [0, 0.04, 0.3, 0.5, 0.7, 0.92, 1],
              },
              scale: { duration: 0.3 },
            }}
          >
            <CardBack size="md" />
          </motion.div>
        )),
      )}

      {/* cards flying out to every seat */}
      {plan.cards.map((c, k) => (
        <motion.div
          key={`deal-${k}`}
          className="absolute left-0 top-0"
          style={{ zIndex: 20 + k }}
          initial={{ x: center.x - 20, y: center.y - 28, rotate: 0, opacity: 0, scale: 1 }}
          animate={{ x: c.to.x - 20, y: c.to.y - 28, rotate: c.spin, opacity: [0, 1, 1, 0], scale: [1, 1, 0.7] }}
          transition={{ delay: c.delay / 1000, duration: 0.38, ease: 'easeOut', opacity: { delay: c.delay / 1000, duration: 0.38, times: [0, 0.1, 0.8, 1] } }}
        >
          <CardBack size="sm" />
        </motion.div>
      ))}

      {/* outer div centres the label under the deck; the inner one animates (framer owns its transform) */}
      <div className="absolute flex w-0 justify-center" style={{ left: center.x, top: center.y + 58 }}>
        <motion.div
          key={stage}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="whitespace-nowrap rounded-full bg-slate-950/80 px-3 py-1 font-display text-sm font-bold text-amber-300 ring-1 ring-amber-300/30"
        >
          {stage === 'shuffle' ? '🔀 Pattey phent rahe hain…' : '🃏 Pattey baante ja rahe hain…'}
        </motion.div>
      </div>
    </div>
  )
}
