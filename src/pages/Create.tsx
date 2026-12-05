import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createRoom } from '../lib/api'
import { suggestDecks } from '../lib/cards'
import { lastName, saveSession } from '../lib/session'
import { winnersLabel } from '../lib/winners'

function Stepper({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" className="btn-ghost h-11 w-11 !p-0 text-2xl" disabled={value <= min} onClick={() => onChange(value - 1)}>
        −
      </button>
      <span className="w-10 text-center font-display text-2xl font-bold">{value}</span>
      <button type="button" className="btn-ghost h-11 w-11 !p-0 text-2xl" disabled={value >= max} onClick={() => onChange(value + 1)}>
        +
      </button>
    </div>
  )
}

/** Server accepts 0 (off) or this range (Bluff:MinTurnTimerSec / MaxTurnTimerSec). */
const TIMER_MIN = 10
const TIMER_MAX = 300

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl px-3 py-2 text-sm font-semibold ring-1 transition active:scale-95 ${
        on ? 'bg-amber-400 text-slate-900 ring-amber-300' : 'bg-white/5 ring-white/10'
      }`}
    >
      {children}
    </button>
  )
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <div className="font-semibold">{label}</div>
        {hint && <div className="text-xs text-slate-400">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

export default function Create() {
  const nav = useNavigate()
  const [name, setName] = useState(lastName())
  const [players, setPlayers] = useState(4)
  const [decks, setDecks] = useState(1)
  const [decksTouched, setDecksTouched] = useState(false)
  const [maxCards, setMaxCards] = useState(4)
  const [turnTimer, setTurnTimer] = useState(0)
  const [customTimer, setCustomTimer] = useState(false)
  const [timerText, setTimerText] = useState('45')
  const [winners, setWinners] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const customSec = Number(timerText)
  const timerError = customTimer && !(customSec >= TIMER_MIN && customSec <= TIMER_MAX)
  const pickTimer = (t: number) => {
    setCustomTimer(false)
    setTurnTimer(t)
  }

  const suggested = suggestDecks(players)
  const changePlayers = (p: number) => {
    setPlayers(p)
    if (!decksTouched) setDecks(suggestDecks(p))
    // "Top N" must leave at least one player without a rank; otherwise it's simply "last tak".
    if (winners >= p - 1) setWinners(0)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Pehle apna naam daal 🙂')
    if (timerError) return setError(`Timer ${TIMER_MIN} se ${TIMER_MAX} second ke beech likho`)
    setBusy(true)
    setError('')
    try {
      const r = await createRoom(name.trim(), {
        maxPlayers: players,
        decks,
        maxCardsPerTurn: maxCards,
        turnTimerSec: customTimer ? customSec : turnTimer,
        winnerPlaces: winners >= players - 1 ? 0 : winners,
      })
      saveSession(r.code, { seatId: r.seatId, playerKey: r.playerKey, name: name.trim() })
      nav(`/r/${r.code}`)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col gap-4 px-4 py-6">
      <header className="flex items-center gap-3">
        <button className="btn-ghost h-11 w-11 !p-0" onClick={() => nav('/')} aria-label="Wapas">
          ←
        </button>
        <h1 className="font-display text-3xl font-extrabold text-amber-300">Naya Game</h1>
      </header>

      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="card-panel flex flex-col gap-2 p-4">
          <span className="font-semibold">Tera naam</span>
          <input className="input" maxLength={16} value={name} onChange={(e) => setName(e.target.value)} placeholder="Jaise: Rahul" autoComplete="nickname" />
        </label>

        <div className="card-panel divide-y divide-white/5 px-4">
          <Row label="Kitne players" hint="3 se 12">
            <Stepper value={players} min={3} max={12} onChange={changePlayers} />
          </Row>
          <Row label="Decks" hint={decks === suggested ? `${players} players ke liye sahi 👍` : `Suggest: ${suggested} deck`}>
            <Stepper
              value={decks}
              min={1}
              max={6}
              onChange={(d) => {
                setDecks(d)
                setDecksTouched(true)
              }}
            />
          </Row>
          <Row label="Ek baari me max cards" hint="Default 4">
            <Stepper value={maxCards} min={1} max={8} onChange={setMaxCards} />
          </Row>
          <div className="py-3">
            <div className="font-semibold">Har turn ka timer</div>
            <div className="text-xs text-slate-400">Time khatam = auto pass (naye round pe server 1 card phenkega)</div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {[0, 15, 30, 60].map((t) => (
                <Chip key={t} on={!customTimer && turnTimer === t} onClick={() => pickTimer(t)}>
                  {t === 0 ? 'Off' : `${t}s`}
                </Chip>
              ))}
              <Chip on={customTimer} onClick={() => setCustomTimer(true)}>
                ✏️ Khud likho
              </Chip>
            </div>
            {customTimer && (
              <label className="mt-2 flex items-center gap-2">
                <input
                  className="input w-24 text-center font-display text-xl"
                  type="number"
                  inputMode="numeric"
                  min={TIMER_MIN}
                  max={TIMER_MAX}
                  autoFocus
                  value={timerText}
                  onChange={(e) => setTimerText(e.target.value.replace(/\D/g, '').slice(0, 3))}
                  aria-label="Turn timer seconds"
                />
                <span className="text-sm text-slate-300">second</span>
                <span className={`text-xs ${timerError ? 'text-rose-400' : 'text-slate-400'}`}>
                  ({TIMER_MIN} se {TIMER_MAX})
                </span>
              </label>
            )}
          </div>

          <div className="py-3">
            <div className="font-semibold">Kitne winners tak khelna hai?</div>
            <div className="text-xs text-slate-400">
              Jitne chuno utni ranks decide hote hi game khatam. "Last tak" = 2nd last tak sab ki rank.
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {Array.from({ length: players - 2 }, (_, i) => i + 1).map((n) => (
                <Chip key={n} on={winners === n} onClick={() => setWinners(n)}>
                  {n === 1 ? '1st' : `Top ${n}`}
                </Chip>
              ))}
              <Chip on={winners === 0} onClick={() => setWinners(0)}>
                🏁 Last tak
              </Chip>
            </div>
            <div className="mt-1.5 text-xs text-amber-200/90">{winnersLabel(winners, players)}</div>
          </div>
        </div>

        {error && <p className="text-center font-semibold text-rose-400">{error}</p>}

        <button className="btn-primary w-full text-xl" disabled={busy}>
          {busy ? 'Ban raha hai…' : '🚀 Game Banao'}
        </button>
      </form>
    </main>
  )
}
