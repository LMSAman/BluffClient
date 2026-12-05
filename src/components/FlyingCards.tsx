import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import type { GameState } from '../lib/types'
import { CardBack } from './PlayingCard'

interface Pt {
  x: number
  y: number
}
interface Flight {
  id: number
  from: Pt
  to: Pt
  count: number
}

let fid = 1

const center = (el: Element | null): Pt | null => {
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}
const seatPt = (seatId: string) => center(document.querySelector(`[data-seat="${seatId}"]`))
const pilePt = () => center(document.querySelector('[data-pile]'))

/** Card backs flying hand → pile on a throw, and pile → loser on a pickup. Purely cosmetic. */
export default function FlyingCards({ state }: { state: GameState }) {
  const [flights, setFlights] = useState<Flight[]>([])
  const prev = useRef<GameState | null>(null)

  useEffect(() => {
    const p = prev.current
    prev.current = state
    if (!p || p.gameNumber !== state.gameNumber) return

    const add = (from: Pt | null, to: Pt | null, count: number) => {
      if (!from || !to || count <= 0) return
      setFlights((f) => [...f, { id: fid++, from, to, count: Math.min(count, 6) }])
    }

    const key = (t: GameState['lastThrow']) => (t ? `${t.seatId}:${t.count}:${t.claimedRank}` : '')
    if (state.lastThrow && state.pile.count > p.pile.count && key(state.lastThrow) !== key(p.lastThrow)) {
      add(seatPt(state.lastThrow.seatId), pilePt(), state.lastThrow.count)
    }

    if (state.phase === 'reveal' && p.phase !== 'reveal' && state.reveal) {
      const r = state.reveal
      const from = pilePt()
      window.setTimeout(() => add(from, seatPt(r.loserSeatId), r.pileCount), 1600)
    }
  }, [state])

  return (
    <div className="pointer-events-none fixed inset-0 z-30">
      {flights.map((f) =>
        Array.from({ length: f.count }).map((_, i) => (
          <motion.div
            key={`${f.id}-${i}`}
            className="absolute left-0 top-0"
            initial={{ x: f.from.x - 29, y: f.from.y - 42, rotate: (i - f.count / 2) * 8, opacity: 1, scale: 1 }}
            animate={{ x: f.to.x - 29, y: f.to.y - 42, rotate: (i - f.count / 2) * 14 + 180, opacity: 0.2, scale: 0.6 }}
            transition={{ duration: 0.55, delay: i * 0.06, ease: 'easeInOut' }}
            onAnimationComplete={() => {
              if (i === f.count - 1) setFlights((all) => all.filter((x) => x.id !== f.id))
            }}
          >
            <CardBack size="md" />
          </motion.div>
        )),
      )}
    </div>
  )
}
