export interface Session {
  seatId: string
  playerKey: string
  name: string
}

const key = (code: string) => `bluff:session:${code.toUpperCase()}`

export function getSession(code: string): Session | null {
  try {
    const raw = localStorage.getItem(key(code))
    if (!raw) return null
    const s = JSON.parse(raw) as Session
    return s?.playerKey ? s : null
  } catch {
    return null
  }
}

export function saveSession(code: string, s: Session) {
  try {
    localStorage.setItem(key(code), JSON.stringify(s))
    localStorage.setItem('bluff:lastName', s.name)
  } catch {
    /* private mode */
  }
}

export function clearSession(code: string) {
  try {
    localStorage.removeItem(key(code))
  } catch {
    /* ignore */
  }
}

export function lastName(): string {
  try {
    return localStorage.getItem('bluff:lastName') ?? ''
  } catch {
    return ''
  }
}
