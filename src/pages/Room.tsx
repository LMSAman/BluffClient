import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getRoom } from '../lib/api'
import { connectionFor, disposeConnection } from '../lib/connection'
import { getSession } from '../lib/session'
import type { RoomInfo } from '../lib/types'
import { useGame } from '../store/game'
import { useWakeLock } from '../hooks'
import JoinForm from '../components/JoinForm'
import Lobby from '../components/Lobby'
import GameTable from '../components/GameTable'
import GameOver from '../components/GameOver'
import ConnectionBanner from '../components/ConnectionBanner'

type Mode = 'loading' | 'join' | 'started' | 'room' | 'error'

function Screen({ emoji, title, text, children }: { emoji: string; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="text-7xl">{emoji}</div>
      <h1 className="font-display text-3xl font-extrabold text-amber-300">{title}</h1>
      {text && <p className="text-slate-300">{text}</p>}
      <div className="mt-2 flex w-full flex-col gap-3">{children}</div>
    </main>
  )
}

export default function RoomPage() {
  const params = useParams()
  const code = (params.code ?? '').toUpperCase()
  const nav = useNavigate()
  const state = useGame((s) => s.state)
  const fatal = useGame((s) => s.fatal)
  const [mode, setMode] = useState<Mode>('loading')
  const [info, setInfo] = useState<RoomInfo | null>(null)
  const [attempt, setAttempt] = useState(0)

  useWakeLock(!!state && state.phase !== 'lobby' && state.phase !== 'finished')

  useEffect(() => {
    useGame.getState().reset(code)
    const c = connectionFor(code)
    let alive = true
    setMode('loading')
    ;(async () => {
      try {
        const i = await getRoom(code)
        if (!alive) return
        setInfo(i)
        if (!i.exists) {
          useGame.getState().setFatal('expired')
          return
        }
        if (getSession(code)) {
          await c.start()
          const r = await c.rejoin()
          if (!alive) return
          if (r?.ok) return setMode('room')
          if (r?.code === 'room_not_found') return
        }
        setMode(i.phase === 'lobby' ? 'join' : 'started')
      } catch {
        if (alive) setMode('error')
      }
    })()
    return () => {
      alive = false
      disposeConnection()
    }
  }, [code, attempt])

  if (fatal === 'expired')
    return (
      <Screen emoji="⌛" title="Room expire ho gaya" text="Ye room ab nahi hai (ya code galat hai). Naya game banao!">
        <Link to="/create" className="btn-primary">🎲 Naya Game Banao</Link>
        <Link to="/" className="btn-ghost">Home</Link>
      </Screen>
    )
  if (fatal === 'kicked')
    return (
      <Screen emoji="🚪" title="Host ne nikaal diya 😢" text="Koi baat nahi, apna khud ka game bana le.">
        <Link to="/create" className="btn-primary">🎲 Naya Game Banao</Link>
      </Screen>
    )
  if (fatal === 'replaced')
    return (
      <Screen emoji="📱" title="Dusri jagah khul gaya" text="Ye game kisi aur tab ya phone pe khul gaya hai.">
        <button
          className="btn-primary"
          onClick={() => {
            useGame.getState().setFatal(null)
            setAttempt((a) => a + 1)
          }}
        >
          Yahin khelna hai
        </button>
      </Screen>
    )

  if (mode === 'loading' || (mode === 'room' && !state))
    return (
      <Screen emoji="🃏" title="Jud rahe hain…">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-amber-300 border-t-transparent" />
      </Screen>
    )

  if (mode === 'error')
    return (
      <Screen emoji="📡" title="Server tak nahi pahunch paye" text="Internet check karo aur dobara try karo.">
        <button className="btn-primary" onClick={() => setAttempt((a) => a + 1)}>🔄 Dobara Try Karo</button>
      </Screen>
    )

  if (mode === 'started')
    return (
      <Screen emoji="🙈" title="Game shuru ho chuka hai" text="Is room me game chal raha hai, ab naye log join nahi kar sakte.">
        <Link to="/create" className="btn-primary">🎲 Apna Game Banao</Link>
        <Link to="/" className="btn-ghost">Home</Link>
      </Screen>
    )

  if (mode === 'join')
    return <JoinForm code={code} info={info} onJoined={() => setMode('room')} onStarted={() => setMode('started')} />

  return (
    <>
      <ConnectionBanner />
      {state!.phase === 'lobby' ? (
        <Lobby state={state!} onLeft={() => nav('/')} />
      ) : state!.phase === 'finished' ? (
        <GameOver state={state!} onLeft={() => nav('/')} />
      ) : (
        <GameTable state={state!} />
      )}
    </>
  )
}
