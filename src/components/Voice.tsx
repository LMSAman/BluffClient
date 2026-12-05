import { useState } from 'react'
import type { GameState } from '../lib/types'
import { useVoice, voice } from '../lib/voice'

const round = 'flex h-10 w-10 items-center justify-center rounded-full text-lg shadow-lg ring-1 transition active:scale-90'

/**
 * Voice chat controls. Not in voice: one "🎙️ Voice" button. In voice: mic on/off, speaker on/off, leave.
 * column = stacked round buttons (table corner); row = inline (lobby, game over).
 */
export function VoiceControls({ state, layout = 'row' }: { state: GameState; layout?: 'row' | 'column' }) {
  const { joined, joining, micOn, speakerOn, needsTap } = useVoice()
  const inVoice = state.players.filter((p) => p.inVoice).length
  const box = layout === 'column' ? 'flex flex-col items-center gap-2' : 'flex items-center gap-2'
  const [more, setMore] = useState(false)

  // Table corner: keep it tiny so it never covers a seat. Mic + "⋯" (speaker / leave pop out on demand).
  if (layout === 'column') {
    if (!joined) {
      return (
        <button
          type="button"
          className={`${round} relative bg-emerald-600 text-white ring-emerald-300/40 disabled:opacity-60`}
          disabled={joining}
          onClick={() => void voice.join()}
          aria-label="Voice chat join karo"
          title="Voice chat join karo"
        >
          {joining ? '…' : '🎙️'}
          {inVoice > 0 && (
            <span className="absolute -right-1 -top-1 rounded-full bg-white px-1 text-[10px] font-bold text-emerald-700">{inVoice}</span>
          )}
        </button>
      )
    }
    return (
      <div className="relative flex items-center gap-1.5">
        <button
          type="button"
          className={`${round} ${micOn ? 'bg-emerald-600 text-white ring-emerald-300/50' : 'bg-slate-800 text-rose-300 ring-rose-400/60'}`}
          onClick={() => void voice.setMic(!micOn)}
          aria-label={micOn ? 'Mic band karo' : 'Mic chalu karo'}
        >
          {micOn ? '🎤' : '🔇'}
        </button>
        {needsTap ? (
          <button type="button" className={`${round} animate-pulse bg-amber-400 text-slate-900 ring-amber-200`} onClick={() => voice.unlockAudio()} aria-label="Awaaz chalu karo">
            🔈
          </button>
        ) : (
          <button
            type="button"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-800/90 text-sm text-slate-200 ring-1 ring-white/15"
            onClick={() => setMore((m) => !m)}
            aria-label="Voice ke aur options"
            aria-expanded={more}
          >
            {speakerOn ? '⋯' : '🔕'}
          </button>
        )}
        {more && (
          <div className="absolute left-0 top-12 z-30 flex flex-col gap-2 rounded-2xl bg-slate-900/95 p-2 shadow-xl ring-1 ring-white/10">
            <button
              type="button"
              className={`${round} ${speakerOn ? 'bg-sky-600 text-white ring-sky-300/50' : 'bg-slate-800 text-rose-300 ring-rose-400/60'}`}
              onClick={() => voice.setSpeaker(!speakerOn)}
              aria-label={speakerOn ? 'Speaker band karo' : 'Speaker chalu karo'}
            >
              {speakerOn ? '🎧' : '🔕'}
            </button>
            <button
              type="button"
              className={`${round} bg-rose-600 text-white ring-rose-300/50`}
              onClick={() => {
                setMore(false)
                void voice.leave()
              }}
              aria-label="Voice chat chhodo"
            >
              📵
            </button>
          </div>
        )}
      </div>
    )
  }

  if (!joined) {
    return (
      <div className={box}>
        <button
          type="button"
          className={`flex h-10 items-center gap-1.5 rounded-full bg-emerald-600 px-3 text-sm font-bold text-white shadow-lg ring-1 ring-emerald-300/40 transition active:scale-95 disabled:opacity-60`}
          disabled={joining}
          onClick={() => void voice.join()}
          aria-label="Voice chat join karo"
        >
          🎙️ {joining ? '…' : 'Voice'}
          {inVoice > 0 && <span className="rounded-full bg-white/25 px-1.5 text-[11px]">{inVoice}</span>}
        </button>
      </div>
    )
  }

  return (
    <div className={box}>
      {needsTap && (
        <button type="button" className={`${round} animate-pulse bg-amber-400 text-slate-900 ring-amber-200`} onClick={() => voice.unlockAudio()} aria-label="Awaaz chalu karo">
          🔈
        </button>
      )}
      <button
        type="button"
        className={`${round} ${micOn ? 'bg-emerald-600 text-white ring-emerald-300/50' : 'bg-slate-800 text-rose-300 ring-rose-400/60'}`}
        onClick={() => void voice.setMic(!micOn)}
        aria-label={micOn ? 'Mic band karo' : 'Mic chalu karo'}
        title={micOn ? 'Mic on (dabao to band)' : 'Mic off (dabao to chalu)'}
      >
        {micOn ? '🎤' : '🔇'}
      </button>
      <button
        type="button"
        className={`${round} ${speakerOn ? 'bg-sky-600 text-white ring-sky-300/50' : 'bg-slate-800 text-rose-300 ring-rose-400/60'}`}
        onClick={() => voice.setSpeaker(!speakerOn)}
        aria-label={speakerOn ? 'Speaker band karo' : 'Speaker chalu karo'}
        title={speakerOn ? 'Speaker on (dabao to sabki awaaz band)' : 'Speaker off (dabao to suno)'}
      >
        {speakerOn ? '🎧' : '🔕'}
      </button>
      <button
        type="button"
        className={`${round} bg-rose-600 text-white ring-rose-300/50`}
        onClick={() => void voice.leave()}
        aria-label="Voice chat chhodo"
        title="Voice chhodo"
      >
        📵
      </button>
    </div>
  )
}

/** Small mic badge for a player's avatar: 🎙️ in voice, 🔇 muted, nothing when not in voice. */
export function VoiceBadge({ inVoice, muted, className = '' }: { inVoice: boolean; muted: boolean; className?: string }) {
  if (!inVoice) return null
  return (
    <span
      className={`flex h-[18px] w-[18px] items-center justify-center rounded-full text-[10px] ring-2 ring-slate-950 ${muted ? 'bg-slate-700' : 'bg-emerald-500'} ${className}`}
      title={muted ? 'Voice me hai, mic band' : 'Voice me hai'}
    >
      {muted ? '🔇' : '🎙️'}
    </span>
  )
}

/** True while this seat's voice is above the talking threshold (computed locally from the audio). */
export const useSpeaking = (seatId: string) => useVoice((s) => !!s.speaking[seatId])
