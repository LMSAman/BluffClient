import { AnimatePresence, motion } from 'framer-motion'
import { conn } from '../lib/connection'
import { useGame } from '../store/game'

export default function ConnectionBanner() {
  const status = useGame((s) => s.status)
  const show = status === 'reconnecting' || status === 'disconnected'
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: -60 }}
          animate={{ y: 0 }}
          exit={{ y: -60 }}
          className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-3 bg-amber-500 px-4 py-2 text-sm font-bold text-slate-900 shadow-lg"
        >
          {status === 'reconnecting' ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-900 border-t-transparent" />
              Connection toot gaya, wapas jud rahe hain…
            </>
          ) : (
            <>
              📡 Connection toot gaya
              <button className="rounded-xl bg-slate-900 px-3 py-1 text-amber-300" onClick={() => void conn()?.reconnectNow()}>
                Wapas Jodo
              </button>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
