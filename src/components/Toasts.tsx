import { AnimatePresence, motion } from 'framer-motion'
import { useGame } from '../store/game'

export default function Toasts() {
  const toasts = useGame((s) => s.toasts)
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ y: -30, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -20, opacity: 0 }}
            className={`max-w-sm rounded-2xl px-4 py-2 text-center text-sm font-semibold shadow-xl ${
              t.kind === 'error' ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-100 ring-1 ring-white/10'
            }`}
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
