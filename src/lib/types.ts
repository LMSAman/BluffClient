export type Phase = 'lobby' | 'dealing' | 'waitingThrow' | 'reveal' | 'finished'
export type Suit = 'S' | 'H' | 'D' | 'C'

export interface CardT {
  id: string
  suit: Suit
  rank: number
}

export interface Settings {
  maxPlayers: number
  decks: number
  maxCardsPerTurn: number
  turnTimerSec: number
  /** 0 = play until one player is left; N = game ends once N players have finished. */
  winnerPlaces: number
}

export interface PlayerT {
  seatId: string
  name: string
  cardCount: number
  online: boolean
  isHost: boolean
  finishedPlace: number | null
  extraCard: boolean
  /** In the room voice chat (and online). */
  inVoice: boolean
  /** In voice with the mic off. */
  voiceMuted: boolean
}

export interface Standing {
  seatId: string
  name: string
  place: number
  cardCount: number
}

export interface RevealT {
  challengerSeatId: string
  throwerSeatId: string
  cards: CardT[]
  claimedRank: number
  wasBluff: boolean
  loserSeatId: string
  pileCount: number
  endsAt: number
}

export interface GameState {
  roomCode: string
  version: number
  serverTime: number
  phase: Phase
  settings: Settings
  me: { seatId: string; isHost: boolean; hand: CardT[] } | null
  players: PlayerT[]
  currentSeatId: string | null
  /** Rank of the running round; null = new round, current player picks any rank. */
  requiredRank: number | null
  /** Players who passed their turn since the last throw. */
  passedTurnSeatIds: string[]
  pile: { count: number }
  /** lastCard: the thrower has no cards left after this throw. */
  lastThrow: { seatId: string; count: number; claimedRank: number; lastCard: boolean } | null
  /** The current player may Check lastThrow (they're the first to act after it). */
  canCheck: boolean
  reveal: RevealT | null
  turnEndsAt: number | null
  /** Phase 'dealing' ends (server clock): the shuffle/deal animation runs until then. */
  dealEndsAt: number | null
  log: string[]
  standings: Standing[]
  /** Seats that voted for a new match; it starts once every seated player has voted. */
  rematchVotes: string[]
  gameNumber: number
}

export interface HubResult {
  ok: boolean
  code?: string | null
  message?: string | null
}

export interface JoinResult extends HubResult {
  seatId?: string | null
  playerKey?: string | null
}

export interface StickerDef {
  id: string
  emoji: string
  text: string
}

export interface StickerEvent {
  seatId: string
  stickerId: string
  at: number
  /** Typed message when stickerId is "chat". Plain text: always rendered as text, never HTML. */
  text?: string | null
}

export interface ChallengeResult {
  challengerSeatId: string
  throwerSeatId: string
  revealedCards: CardT[]
  claimedRank: number
  wasBluff: boolean
  loserSeatId: string
  pileCount: number
}

export interface RoomInfo {
  exists: boolean
  phase: Phase | null
  playerCount: number
  maxPlayers: number
  hostName: string | null
}

export interface AppConfig {
  minPlayers: number
  maxPlayers: number
  maxDecks: number
  maxCardsPerTurnLimit: number
  nameMaxLength: number
  stickerCooldownMs: number
  stickers: StickerDef[]
  /** WebRTC ICE servers: the API's built-in STUN plus anything configured on the server. */
  iceServers?: RTCIceServer[]
}

export interface CreateSettings {
  maxPlayers: number
  decks: number
  maxCardsPerTurn: number
  turnTimerSec: number
  /** 0 = play until one player is left; N = game ends once N players have finished. */
  winnerPlaces: number
}

/** WebRTC signalling relayed by the hub from one seat to another. payload = JSON (SDP or ICE candidate). */
export interface VoiceSignal {
  fromSeatId: string
  kind: 'offer' | 'answer' | 'ice'
  payload: string
}
