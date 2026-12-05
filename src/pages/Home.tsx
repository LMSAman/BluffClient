import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { PlayingCard } from '../components/PlayingCard'

const CODE_CHARS = /[^ABCDEFGHJKLMNPQRSTUVWXYZ23456789]/g

export default function Home() {
  const nav = useNavigate()
  const [joining, setJoining] = useState(false)
  const [code, setCode] = useState('')

  const go = () => {
    if (code.length === 6) nav(`/r/${code}`)
  }

  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-8 px-4 py-10">
      <div className="relative h-36 w-56">
        {[
          { card: { id: 'a', suit: 'S' as const, rank: 1 }, r: -18, x: -60 },
          { card: { id: 'b', suit: 'H' as const, rank: 13 }, r: 0, x: 0 },
          { card: { id: 'c', suit: 'D' as const, rank: 7 }, r: 18, x: 60 },
        ].map(({ card, r, x }, i) => (
          <motion.div
            key={card.id}
            className="absolute left-1/2 top-2 -ml-8"
            initial={{ y: 60, opacity: 0, rotate: 0, x: 0 }}
            animate={{ y: i === 1 ? -6 : 6, opacity: 1, rotate: r, x }}
            transition={{ delay: 0.1 * i, type: 'spring', stiffness: 160, damping: 14 }}
          >
            <PlayingCard card={card} size="lg" faceDown={i === 1} />
          </motion.div>
        ))}
      </div>

      <div className="text-center">
        <h1 className="font-display text-6xl font-extrabold tracking-tight text-amber-300 drop-shadow">Bluff</h1>
        <p className="mt-1 text-slate-300">Jhooth pakdo, cards khatam karo 🃏</p>
      </div>

      <div className="flex w-full flex-col gap-3">
        <button className="btn-primary w-full text-xl" onClick={() => nav('/create')}>
          🎲 Naya Game Banao
        </button>

        {!joining ? (
          <button className="btn-ghost w-full" onClick={() => setJoining(true)}>
            🔑 Code se Join Karo
          </button>
        ) : (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card-panel flex flex-col gap-3 p-4">
            <input
              autoFocus
              className="input text-center font-display text-3xl tracking-[0.3em] uppercase"
              inputMode="text"
              autoCapitalize="characters"
              autoComplete="off"
              maxLength={6}
              placeholder="K7M2QX"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(CODE_CHARS, '').slice(0, 6))}
              onKeyDown={(e) => e.key === 'Enter' && go()}
            />
            <button className="btn-green w-full" disabled={code.length !== 6} onClick={go}>
              Chalo andar 🚪
            </button>
          </motion.div>
        )}
      </div>

      <details className="w-full text-sm text-slate-400">
        <summary className="cursor-pointer text-center">Kaise khelte hain? 🤔</summary>
        <ul className="mt-3 list-disc space-y-1 pl-5">
          <li>Round shuru karne wala koi bhi rank bolke 1 ya zyada cards ulte phenkta hai. Sach ya jhooth, teri marzi 😏</li>
          <li>Sab baari baari khelte hain. Teri baari pe 3 option: pichle wale ko Check karo, usi rank ke naam pe phenko, ya Pass karo. Baaki sab wait karte hain.</li>
          <li>Sab pass kar dein to baari wapas aakhri phenkne wale ke paas aati hai: wo chahe to usi rank ke aur cards phenke (round chalta rahega), ya pass kare, tab pile hata diya jaata hai aur wahi naya round shuru karta hai.</li>
          <li>Pichle throw ko koi bhi apni baari pe Check kar sakta hai, chahe beech wale pass kar chuke hon. Mauka tab tak hai jab tak koi upar se phenk na de ya baari ghoom ke phenkne wale tak na aa jaaye. Jhooth pakda gaya to phenkne wala pile uthata hai aur pakadne wale ki baari; sach tha to check karne wala pile uthata hai aur phenkne wale ki baari.</li>
          <li>Koi apna aakhri card phenke to sabki screen pe 🚨 LAST CARD alert aata hai. Check karna hai to abhi karo!</li>
          <li>Jiske cards pehle khatam, wo jeeta! 🏆 Room banate waqt chuno kitne winners tak khelna hai: sirf 1st, Top 2, Top 3… ya "Last tak" (jab tak ek hi player na bache, wo haara).</li>
          <li>Naya match tabhi shuru hoga jab sab players 🔁 vote de dein (game ke beech bhi vote de sakte ho).</li>
        </ul>
      </details>
    </main>
  )
}
