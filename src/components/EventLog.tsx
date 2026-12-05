import { AnimatePresence, motion } from 'framer-motion'

export default function EventLog({ open, log, onClose }: { open: boolean; log: string[]; onClose: () => void }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="card-panel absolute inset-x-3 top-12 z-40 mx-auto max-h-[50vh] max-w-md overflow-y-auto p-3 text-sm"
          >
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Kya kya hua 📜</h3>
              <button className="rounded-full bg-white/10 px-3 py-1 text-xs" onClick={onClose}>
                Band karo
              </button>
            </div>
            <ul className="flex flex-col gap-1">
              {[...log].reverse().map((line, i) => (
                <li key={`${log.length - i}-${line}`} className={`rounded-lg px-2 py-1 ${i === 0 ? 'bg-amber-400/10 text-amber-100' : 'text-slate-300'}`}>
                  {line}
                </li>
              ))}
            </ul>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
