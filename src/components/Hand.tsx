import { motion } from 'framer-motion'
import type { CardT } from '../lib/types'
import { PlayingCard } from './PlayingCard'

/** Fanned, horizontally scrollable hand. Tap a card to lift (select) it. */
export default function Hand({
  cards,
  selected,
  onToggle,
  seatId,
  disabled,
}: {
  cards: CardT[]
  selected: string[]
  onToggle: (id: string) => void
  seatId: string
  disabled?: boolean
}) {
  if (cards.length === 0)
    return (
      <div data-seat={seatId} className="flex h-[7.2rem] items-center justify-center text-sm text-slate-400">
        Koi card nahi bacha 🎉
      </div>
    )

  return (
    <div data-seat={seatId} className="no-scrollbar w-full overflow-x-auto overflow-y-hidden px-4 pb-1 pt-6">
      <div className="mx-auto flex w-max pr-2">
        {cards.map((c, i) => {
          const sel = selected.includes(c.id)
          const newGroup = i > 0 && cards[i - 1].rank !== c.rank
          return (
            <motion.button
              key={c.id}
              layout
              type="button"
              disabled={disabled}
              onClick={() => onToggle(c.id)}
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: sel ? -20 : 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              className={`relative shrink-0 rounded-lg ${i === 0 ? '' : newGroup ? '-ml-5' : '-ml-9'} ${
                sel ? 'ring-[3px] ring-amber-400 shadow-lg shadow-amber-400/40' : ''
              }`}
              // Keep stacking order even when lifted, so tapping the next card never hits the selected one.
              style={{ zIndex: i }}
              aria-pressed={sel}
            >
              <PlayingCard card={c} />
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}
