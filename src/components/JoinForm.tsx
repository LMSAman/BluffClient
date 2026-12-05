import { useState } from 'react'
import { connectionFor } from '../lib/connection'
import { lastName } from '../lib/session'
import type { RoomInfo } from '../lib/types'

export default function JoinForm({
  code,
  info,
  onJoined,
  onStarted,
}: {
  code: string
  info: RoomInfo | null
  onJoined: () => void
  onStarted: () => void
}) {
  const [name, setName] = useState(lastName())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Naam to daal bhai 🙂')
    setBusy(true)
    setError('')
    try {
      const r = await connectionFor(code).join(name.trim())
      if (r.ok) return onJoined()
      if (r.code === 'game_started') return onStarted()
      setError(r.message ?? 'Join nahi ho paya')
    } catch {
      setError('Server se connect nahi ho paya, dobara try karo')
    }
    setBusy(false)
  }

  const full = info && info.playerCount >= info.maxPlayers

  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="text-center">
        <div className="text-6xl">🃏</div>
        <h1 className="mt-2 font-display text-4xl font-extrabold text-amber-300">Bluff khelne aaja!</h1>
        {info?.hostName && (
          <p className="mt-2 text-slate-300">
            <b className="text-white">{info.hostName}</b> ne bulaya hai · Room <span className="font-mono tracking-widest">{code}</span>
          </p>
        )}
        {info && (
          <p className="text-sm text-slate-400">
            {info.playerCount}/{info.maxPlayers} players andar hain
          </p>
        )}
      </div>

      <form onSubmit={submit} className="card-panel flex flex-col gap-3 p-4">
        <label className="font-semibold" htmlFor="name">
          Apna naam daal
        </label>
        <input
          id="name"
          autoFocus
          className="input"
          maxLength={16}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Jaise: Priya"
          autoComplete="nickname"
        />
        {error && <p className="text-sm font-semibold text-rose-400">{error}</p>}
        <button className="btn-primary w-full text-xl" disabled={busy || !!full}>
          {full ? 'Room full hai 😬' : busy ? 'Jud raha hai…' : 'Join Karo 🚀'}
        </button>
      </form>
    </main>
  )
}
