import { initials, seatColor } from '../lib/cards'

export default function Avatar({
  seatId,
  name,
  size = 44,
  online = true,
  glow = false,
  speaking = false,
}: {
  seatId: string
  name: string
  size?: number
  online?: boolean
  glow?: boolean
  /** Talking in voice chat right now: green ring. */
  speaking?: boolean
}) {
  return (
    <div
      className={`relative flex shrink-0 items-center justify-center rounded-full font-display font-extrabold text-white ${
        speaking ? 'ring-4 ring-emerald-400 shadow-[0_0_14px_4px_rgba(52,211,153,.7)]' : glow ? 'animate-glow' : 'ring-2 ring-white/20'
      } ${online ? '' : 'grayscale opacity-60'}`}
      style={{ width: size, height: size, background: seatColor(seatId), fontSize: size * 0.4 }}
    >
      {initials(name) || '?'}
      <span
        className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-slate-950 ${online ? 'bg-emerald-400' : 'bg-slate-500'}`}
        title={online ? 'online' : 'offline'}
      />
    </div>
  )
}
