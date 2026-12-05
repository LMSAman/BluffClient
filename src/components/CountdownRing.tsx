import { useCountdown } from '../hooks'

/** Circular countdown driven by a server timestamp (skew-corrected via serverTime). */
export default function CountdownRing({
  endsAt,
  totalMs,
  size = 84,
  stroke = 6,
  children,
}: {
  endsAt: number
  totalMs: number
  size?: number
  stroke?: number
  children?: React.ReactNode
}) {
  const left = useCountdown(endsAt)
  const frac = totalMs > 0 ? Math.min(1, left / totalMs) : 0
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const urgent = left < 3000
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.12)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={urgent ? '#f43f5e' : '#fbbf24'}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: 'stroke-dashoffset 100ms linear, stroke 200ms' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {children ?? <span className="font-display text-xl font-bold">{Math.ceil(left / 1000)}</span>}
      </div>
    </div>
  )
}

export function SecondsLeft({ endsAt }: { endsAt: number }) {
  const left = useCountdown(endsAt)
  return <span className={left < 5000 ? 'text-rose-400' : ''}>{Math.ceil(left / 1000)}s</span>
}
