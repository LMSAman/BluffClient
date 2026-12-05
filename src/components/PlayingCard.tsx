import type { CardT } from '../lib/types'
import { isRed, rankLabel, suitSymbol } from '../lib/cards'

type Size = 'sm' | 'md' | 'lg'

const sizes: Record<Size, { box: string; corner: string; center: string }> = {
  sm: { box: 'w-10 h-14 rounded-md', corner: 'text-[10px]', center: 'text-xl' },
  md: { box: 'w-[3.6rem] h-[5.2rem] rounded-lg', corner: 'text-xs', center: 'text-3xl' },
  lg: { box: 'w-16 h-24 rounded-xl', corner: 'text-sm', center: 'text-4xl' },
}

export function CardBack({ size = 'md', className = '' }: { size?: Size; className?: string }) {
  return (
    <div
      className={`${sizes[size].box} ${className} relative overflow-hidden border-2 border-white/90 shadow-md`}
      style={{
        background:
          'repeating-linear-gradient(45deg, #4338ca 0 6px, #3730a3 6px 12px), linear-gradient(#4338ca,#312e81)',
      }}
    >
      <div className="absolute inset-1 flex items-center justify-center rounded-[inherit] border border-white/30">
        <span className="font-display text-lg font-extrabold text-white/80">B</span>
      </div>
    </div>
  )
}

export function PlayingCard({
  card,
  size = 'md',
  faceDown = false,
  dim = false,
  className = '',
}: {
  card: Pick<CardT, 'suit' | 'rank'> & { id?: string }
  size?: Size
  faceDown?: boolean
  dim?: boolean
  className?: string
}) {
  if (faceDown) return <CardBack size={size} className={className} />
  const s = sizes[size]
  const color = isRed(card.suit) ? 'text-rose-600' : 'text-slate-900'
  return (
    <div className={`${s.box} ${className} relative select-none border border-slate-300 bg-white shadow-md ${dim ? 'opacity-50' : ''}`}>
      <div className={`absolute left-1 top-0.5 flex flex-col items-center leading-none ${color} ${s.corner} font-bold`}>
        <span>{rankLabel(card.rank)}</span>
        <span>{suitSymbol[card.suit]}</span>
      </div>
      <div className={`absolute inset-0 flex items-center justify-center ${color} ${s.center}`}>{suitSymbol[card.suit]}</div>
      <div className={`absolute bottom-0.5 right-1 flex rotate-180 flex-col items-center leading-none ${color} ${s.corner} font-bold`}>
        <span>{rankLabel(card.rank)}</span>
        <span>{suitSymbol[card.suit]}</span>
      </div>
    </div>
  )
}
