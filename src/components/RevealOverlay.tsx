import { AnimatePresence, motion } from 'framer-motion'
import type { CardT, GameState } from '../lib/types'
import { rankLabel, rankWords } from '../lib/cards'
import { CardBack, PlayingCard } from './PlayingCard'

function FlipCard({ card, delay, wrong }: { card: CardT; delay: number; wrong: boolean }) {
  return (
    <div style={{ perspective: 600 }} className="relative">
      <motion.div
        initial={{ rotateY: 180 }}
        animate={{ rotateY: 0 }}
        transition={{ delay, duration: 0.5, ease: 'easeOut' }}
        style={{ transformStyle: 'preserve-3d' }}
        className="relative"
      >
        <div style={{ backfaceVisibility: 'hidden' }}>
          <PlayingCard card={card} size="lg" />
        </div>
        <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
          <CardBack size="lg" />
        </div>
      </motion.div>
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: delay + 0.45, type: 'spring' }}
        className={`absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold text-white shadow ${
          wrong ? 'bg-rose-500' : 'bg-emerald-500'
        }`}
      >
        {wrong ? '✗' : '✓'}
      </motion.div>
    </div>
  )
}

export default function RevealOverlay({ state }: { state: GameState }) {
  const r = state.phase === 'reveal' ? state.reveal : null
  const name = (id: string) => state.players.find((p) => p.seatId === id)?.name ?? '?'
  const me = state.me?.seatId

  let headline = ''
  if (r) {
    if (r.wasBluff) headline = r.throwerSeatId === me ? 'Bluff pakda gaya! 🤥 Pile utha le' : `Bluff pakda gaya! 🤥 ${name(r.throwerSeatId)} pile uthayega`
    else headline = r.challengerSeatId === me ? 'Galat check kiya, ab tu utha pile 😂' : `${name(r.throwerSeatId)} sach bol raha tha! ${name(r.challengerSeatId)} pile uthayega 😂`
  }
  const flipsDone = r ? 0.3 + r.cards.length * 0.2 + 0.5 : 0

  return (
    <AnimatePresence>
      {r && (
        <motion.div
          key={`${r.throwerSeatId}-${r.endsAt}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-black/55 px-4"
        >
          <motion.div
            initial={{ scale: 0.8, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className={`card-panel w-full max-w-sm p-5 text-center ring-2 ${r.wasBluff ? 'ring-rose-500/60' : 'ring-emerald-500/60'}`}
          >
            <p className="text-sm text-slate-300">
              🔍 <b className="text-white">{name(r.challengerSeatId)}</b> ne <b className="text-white">{name(r.throwerSeatId)}</b> ko check kiya
            </p>
            <p className="text-xs text-slate-400">
              Claim tha: {rankWords(r.cards.length, r.claimedRank)} ({rankLabel(r.claimedRank)})
            </p>
            <div className="my-4 flex flex-wrap justify-center gap-2">
              {r.cards.map((c, i) => (
                <FlipCard key={c.id} card={c} delay={0.3 + i * 0.2} wrong={c.rank !== r.claimedRank} />
              ))}
            </div>
            <motion.p
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: flipsDone, type: 'spring', stiffness: 200 }}
              className={`font-display text-2xl font-extrabold leading-tight ${r.wasBluff ? 'text-rose-400' : 'text-emerald-400'}`}
            >
              {headline}
            </motion.p>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: flipsDone + 0.2 }} className="mt-1 text-sm text-slate-300">
              +{r.pileCount} cards → {r.loserSeatId === me ? 'tere paas' : name(r.loserSeatId)}
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
