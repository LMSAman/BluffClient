import type { Suit } from './types'

export const rankLabel = (r: number) => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' } as Record<number, string>)[r] ?? String(r)

const plural: Record<number, string> = {
  1: 'Aces', 2: 'twos', 3: 'threes', 4: 'fours', 5: 'fives', 6: 'sixes', 7: 'sevens',
  8: 'eights', 9: 'nines', 10: 'tens', 11: 'Jacks', 12: 'Queens', 13: 'Kings',
}
const singular: Record<number, string> = {
  1: 'Ace', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven',
  8: 'eight', 9: 'nine', 10: 'ten', 11: 'Jack', 12: 'Queen', 13: 'King',
}
export const rankWords = (count: number, rank: number) => `${count} ${count === 1 ? singular[rank] : plural[rank]}`

export const suitSymbol: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' }
export const isRed = (s: Suit) => s === 'H' || s === 'D'

export const suggestDecks = (players: number) => (players >= 9 ? 3 : players >= 6 ? 2 : 1)

const palette = [
  '#f97316', '#22c55e', '#3b82f6', '#e11d48', '#a855f7', '#14b8a6',
  '#eab308', '#ec4899', '#6366f1', '#84cc16', '#06b6d4', '#f43f5e',
]
export const seatColor = (seatId: string) => {
  const n = parseInt(seatId.replace(/\D/g, ''), 10) || 0
  return palette[(n - 1 + palette.length) % palette.length]
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => Array.from(w)[0]?.toUpperCase() ?? '')
    .join('')
