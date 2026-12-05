import { create } from 'zustand'
import type { GameState, VoiceSignal } from './types'
import { conn } from './connection'
import { useGame } from '../store/game'
import { getIce } from './api'

/** Test switch: only relayed (TURN) candidates. Turn on with ?relay=1 in the URL, off with ?relay=0. */
function forceRelay(): boolean {
  try {
    const q = new URLSearchParams(window.location.search).get('relay')
    if (q === '1') localStorage.setItem('bluff:forceRelay', '1')
    if (q === '0') localStorage.removeItem('bluff:forceRelay')
    return localStorage.getItem('bluff:forceRelay') === '1'
  } catch {
    return false
  }
}

/**
 * Room voice chat over WebRTC, full mesh: every player in voice has one RTCPeerConnection to every other one.
 * Audio flows phone ↔ phone (DTLS-SRTP encrypted). The game hub only relays offer/answer/ICE messages
 * (VoiceSignal) and keeps who is in voice / muted in the room state.
 *
 * Who calls whom is fixed by seat number (lower seat sends the offer), so two peers never offer at once.
 * Anything that goes wrong on a link (failed ICE, the other side rejoined) → the offering side rebuilds it.
 */

export type PeerStatus = 'connecting' | 'connected' | 'failed'

interface VoiceStore {
  /** STUN/TURN list from /api/config (the API's built-in STUN + anything configured on the server). */
  iceServers: RTCIceServer[]
  joined: boolean
  joining: boolean
  micOn: boolean
  speakerOn: boolean
  /** Browser blocked autoplay (mostly iPhone): one tap on the page starts the sound. */
  needsTap: boolean
  speaking: Record<string, boolean>
  peers: Record<string, PeerStatus>
  setIceServers: (s: RTCIceServer[]) => void
}

export const useVoice = create<VoiceStore>()((set) => ({
  iceServers: [],
  joined: false,
  joining: false,
  micOn: true,
  speakerOn: true,
  needsTap: false,
  speaking: {},
  peers: {},
  setIceServers: (iceServers) => set({ iceServers }),
}))

interface Peer {
  seatId: string
  pc: RTCPeerConnection
  /** We send the offer for this link (lower seat number). */
  offerer: boolean
  audio: HTMLAudioElement
  pendingIce: RTCIceCandidateInit[]
  analyser?: AnalyserNode
  restartTimer?: number
}

const seatNum = (id: string) => Number(id.replace(/\D/g, '')) || 0
const SPEAK_LEVEL = 0.035

class VoiceManager {
  private stream: MediaStream | null = null
  private ctx: AudioContext | null = null
  private localAnalyser: AnalyserNode | null = null
  private peers = new Map<string, Peer>()
  private meterTimer: number | undefined
  private me: string | null = null
  private rejoinAsked = false

  private get store() {
    return useVoice.getState()
  }

  /** Must be called from a tap (mic permission + iPhone audio unlock need a user gesture). */
  async join() {
    if (this.store.joined || this.store.joining) return
    const c = conn()
    if (!c) return
    useVoice.setState({ joining: true })
    const ice = getIce()
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      })
    } catch (e) {
      useVoice.setState({ joining: false })
      const name = (e as DOMException)?.name
      useGame
        .getState()
        .toast(name === 'NotAllowedError' ? 'Mic ki permission do, tabhi voice chalega 🎙️' : 'Mic nahi mila 😕 (HTTPS aur mic check karo)')
      return
    }

    const fresh = await ice
    if (fresh?.length) this.store.setIceServers(fresh)

    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    this.ctx = new AC()
    void this.ctx.resume()
    this.localAnalyser = this.analyse(this.stream)
    const micOn = this.store.micOn
    this.stream.getAudioTracks().forEach((t) => (t.enabled = micOn))

    const r = await c.invoke('VoiceJoin', !micOn)
    if (!r.ok) {
      this.teardown()
      return
    }
    useVoice.setState({ joined: true, joining: false, needsTap: false })
    this.meterTimer = window.setInterval(() => this.meter(), 150)
    const s = useGame.getState().state
    if (s) this.sync(s)
  }

  async leave() {
    if (!this.store.joined && !this.store.joining) return
    this.teardown()
    await conn()?.invoke('VoiceLeave')
  }

  async setMic(on: boolean) {
    useVoice.setState({ micOn: on })
    this.stream?.getAudioTracks().forEach((t) => (t.enabled = on))
    if (this.store.joined) await conn()?.invoke('VoiceMute', !on)
  }

  setSpeaker(on: boolean) {
    useVoice.setState({ speakerOn: on })
    for (const p of this.peers.values()) p.audio.muted = !on
  }

  /** After an autoplay block: called from a tap. */
  unlockAudio() {
    void this.ctx?.resume()
    for (const p of this.peers.values()) void p.audio.play().catch(() => {})
    useVoice.setState({ needsTap: false })
  }

  /** Room state changed: open links to everyone in voice, close links to whoever left. */
  sync(s: GameState) {
    if (!this.store.joined) return
    const me = s.me?.seatId ?? null
    if (!me) return
    this.me = me

    // The server drops our voice flag when the connection blips; say we're still here.
    const mine = s.players.find((p) => p.seatId === me)
    if (mine && !mine.inVoice) {
      if (!this.rejoinAsked) {
        this.rejoinAsked = true
        this.closeAllPeers()
        void conn()
          ?.invoke('VoiceJoin', !this.store.micOn)
          .finally(() => (this.rejoinAsked = false))
      }
      return
    }

    const want = new Set(s.players.filter((p) => p.inVoice && p.seatId !== me).map((p) => p.seatId))
    for (const id of [...this.peers.keys()]) if (!want.has(id)) this.closePeer(id)
    for (const id of want) if (!this.peers.has(id)) this.openPeer(id)
  }

  /** Our hub connection came back: the server forgot we were in voice and peers dropped us. */
  onReconnected() {
    if (!this.store.joined) return
    this.closeAllPeers()
    void conn()?.invoke('VoiceJoin', !this.store.micOn)
  }

  async onSignal(m: VoiceSignal) {
    if (!this.store.joined || !this.me) return
    let payload: unknown
    try {
      payload = JSON.parse(m.payload)
    } catch {
      return
    }
    let peer = this.peers.get(m.fromSeatId)
    try {
      if (m.kind === 'offer') {
        // A fresh offer for a link that already had a session = the other side rebuilt it. Start clean.
        if (peer && (peer.offerer || peer.pc.remoteDescription)) {
          this.closePeer(m.fromSeatId)
          peer = undefined
        }
        peer ??= this.openPeer(m.fromSeatId, false)
        await peer.pc.setRemoteDescription(payload as RTCSessionDescriptionInit)
        await this.flushIce(peer)
        await peer.pc.setLocalDescription(await peer.pc.createAnswer())
        this.send(peer.seatId, 'answer', peer.pc.localDescription)
      } else if (m.kind === 'answer') {
        if (peer?.pc.signalingState === 'have-local-offer') {
          await peer.pc.setRemoteDescription(payload as RTCSessionDescriptionInit)
          await this.flushIce(peer)
        }
      } else if (m.kind === 'ice' && peer) {
        const cand = payload as RTCIceCandidateInit
        if (peer.pc.remoteDescription) await peer.pc.addIceCandidate(cand).catch(() => {})
        else peer.pendingIce.push(cand)
      }
    } catch (e) {
      if (import.meta.env.DEV) console.warn('voice signal', m.kind, e)
    }
  }

  // ───────────────────────── links ─────────────────────────

  private openPeer(seatId: string, offerer = seatNum(this.me ?? '') < seatNum(seatId)): Peer {
    const pc = new RTCPeerConnection({
      iceServers: this.store.iceServers,
      iceTransportPolicy: forceRelay() ? 'relay' : 'all',
    })
    const audio = new Audio()
    audio.autoplay = true
    audio.setAttribute('playsinline', '')
    audio.muted = !this.store.speakerOn
    audio.style.display = 'none'
    document.body.appendChild(audio)

    const peer: Peer = { seatId, pc, offerer, audio, pendingIce: [] }
    this.peers.set(seatId, peer)
    this.setPeerStatus(seatId, 'connecting')

    this.stream?.getAudioTracks().forEach((t) => pc.addTrack(t, this.stream!))
    pc.onicecandidate = (e) => {
      if (e.candidate) this.send(seatId, 'ice', e.candidate.toJSON())
    }
    pc.ontrack = (e) => {
      const remote = e.streams[0] ?? new MediaStream([e.track])
      audio.srcObject = remote
      audio.play().catch(() => useVoice.setState({ needsTap: true }))
      peer.analyser = this.analyse(remote) ?? undefined
    }
    pc.onconnectionstatechange = () => {
      if (this.peers.get(seatId) !== peer) return
      const st = pc.connectionState
      if (st === 'connected') {
        window.clearTimeout(peer.restartTimer)
        this.setPeerStatus(seatId, 'connected')
      } else if (st === 'failed') {
        this.setPeerStatus(seatId, 'failed')
        this.scheduleRebuild(peer, 2000)
      } else if (st === 'disconnected') {
        this.setPeerStatus(seatId, 'connecting')
        this.scheduleRebuild(peer, 8000) // often recovers by itself
      }
    }

    if (offerer) {
      void (async () => {
        try {
          await pc.setLocalDescription(await pc.createOffer())
          this.send(seatId, 'offer', pc.localDescription)
        } catch (e) {
          if (import.meta.env.DEV) console.warn('voice offer', e)
        }
      })()
      this.scheduleRebuild(peer, 20000) // never connected → try again from scratch
    }
    return peer
  }

  /** Only the offering side rebuilds; the other side follows its fresh offer. */
  private scheduleRebuild(peer: Peer, ms: number) {
    if (!peer.offerer) return
    window.clearTimeout(peer.restartTimer)
    peer.restartTimer = window.setTimeout(() => {
      if (this.peers.get(peer.seatId) !== peer || peer.pc.connectionState === 'connected') return
      this.closePeer(peer.seatId)
      const s = useGame.getState().state
      if (s?.players.some((p) => p.seatId === peer.seatId && p.inVoice)) this.openPeer(peer.seatId)
    }, ms)
  }

  private closePeer(seatId: string) {
    const p = this.peers.get(seatId)
    if (!p) return
    window.clearTimeout(p.restartTimer)
    p.pc.onicecandidate = p.pc.ontrack = p.pc.onconnectionstatechange = null
    p.pc.close()
    p.audio.srcObject = null
    p.audio.remove()
    this.peers.delete(seatId)
    useVoice.setState((st) => {
      const peers = { ...st.peers }
      const speaking = { ...st.speaking }
      delete peers[seatId]
      delete speaking[seatId]
      return { peers, speaking }
    })
  }

  private closeAllPeers() {
    for (const id of [...this.peers.keys()]) this.closePeer(id)
  }

  private async flushIce(peer: Peer) {
    const list = peer.pendingIce.splice(0)
    for (const c of list) await peer.pc.addIceCandidate(c).catch(() => {})
  }

  private send(to: string, kind: 'offer' | 'answer' | 'ice', data: unknown) {
    void conn()?.invokeQuiet('VoiceSignal', to, kind, JSON.stringify(data))
  }

  private setPeerStatus(seatId: string, status: PeerStatus) {
    useVoice.setState((st) => (st.peers[seatId] === status ? st : { peers: { ...st.peers, [seatId]: status } }))
  }

  // ───────────────────────── who is talking ─────────────────────────

  private analyse(stream: MediaStream): AnalyserNode | null {
    if (!this.ctx) return null
    try {
      const src = this.ctx.createMediaStreamSource(stream)
      const an = this.ctx.createAnalyser()
      an.fftSize = 512
      src.connect(an) // not to destination: playback goes through the <audio> element
      return an
    } catch {
      return null
    }
  }

  private level(an: AnalyserNode | null | undefined) {
    if (!an) return 0
    const buf = new Uint8Array(an.fftSize)
    an.getByteTimeDomainData(buf)
    let sum = 0
    for (const v of buf) sum += ((v - 128) / 128) ** 2
    return Math.sqrt(sum / buf.length)
  }

  private meter() {
    const next: Record<string, boolean> = {}
    if (this.me && this.store.micOn && this.level(this.localAnalyser) > SPEAK_LEVEL) next[this.me] = true
    for (const p of this.peers.values()) if (this.level(p.analyser) > SPEAK_LEVEL) next[p.seatId] = true
    const cur = this.store.speaking
    const same = Object.keys(next).length === Object.keys(cur).length && Object.keys(next).every((k) => cur[k])
    if (!same) useVoice.setState({ speaking: next })
  }

  /** Everything off: links, mic, meters. Safe to call twice. */
  teardown() {
    window.clearInterval(this.meterTimer)
    this.closeAllPeers()
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    void this.ctx?.close().catch(() => {})
    this.ctx = null
    this.localAnalyser = null
    useVoice.setState({ joined: false, joining: false, needsTap: false, speaking: {}, peers: {} })
  }
}

export const voice = new VoiceManager()
