// Tiny synthesized sound effects (no audio files) + haptics.

let ctx: AudioContext | null = null
let muted = (() => {
  try {
    return localStorage.getItem('bluff:muted') === '1'
  } catch {
    return false
  }
})()

export const isMuted = () => muted
export function setMuted(m: boolean) {
  muted = m
  try {
    localStorage.setItem('bluff:muted', m ? '1' : '0')
  } catch {
    /* ignore */
  }
}

function audio(): AudioContext | null {
  if (muted) return null
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.15) {
  const a = audio()
  if (!a) return
  const t = a.currentTime + start
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}

function swish(dur = 0.18, freq = 1800, gain = 0.25) {
  const a = audio()
  if (!a) return
  const len = Math.floor(a.sampleRate * dur)
  const buf = a.createBuffer(1, len, a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len)
  const src = a.createBufferSource()
  src.buffer = buf
  const f = a.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = freq
  const g = a.createGain()
  g.gain.value = gain
  src.connect(f).connect(g).connect(a.destination)
  src.start()
}

export const sfx = {
  tap: () => tone(660, 0, 0.05, 'triangle', 0.06),
  throw: () => swish(),
  /** One card sliding across the felt. */
  deal: () => swish(0.07, 2600, 0.12),
  /** Riffle: a quick burst of tiny card flicks. */
  shuffle: (ms = 600) => {
    const n = 14
    for (let i = 0; i < n; i++) window.setTimeout(() => swish(0.03, 3200 + Math.random() * 800, 0.1), (i * ms) / n)
  },
  turn: () => {
    tone(880, 0, 0.12)
    tone(1320, 0.1, 0.18)
  },
  check: () => {
    tone(220, 0, 0.15, 'square', 0.08)
    tone(180, 0.12, 0.2, 'square', 0.08)
  },
  bluff: () => {
    tone(523, 0, 0.1, 'triangle')
    tone(392, 0.1, 0.1, 'triangle')
    tone(262, 0.2, 0.3, 'triangle')
  },
  truth: () => {
    tone(523, 0, 0.1, 'triangle')
    tone(659, 0.1, 0.1, 'triangle')
    tone(784, 0.2, 0.25, 'triangle')
  },
  pop: () => tone(990, 0, 0.07, 'sine', 0.08),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.11, 0.25, 'triangle', 0.12)),
  error: () => tone(160, 0, 0.18, 'sawtooth', 0.05),
}

export function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* unsupported */
  }
}
