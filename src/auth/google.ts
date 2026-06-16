import { GOOGLE_CLIENT_ID, GOOGLE_SCOPES } from './config'

// Minimal typing for the Google Identity Services token-client we use.
interface TokenResponse {
  access_token: string
  expires_in?: number
  error?: string
}
interface TokenClient {
  callback: (resp: TokenResponse) => void
  error_callback?: (err: { type?: string }) => void
  requestAccessToken: (opts?: { prompt?: '' | 'consent' | 'none' }) => void
}
interface Gis {
  accounts: {
    oauth2: {
      initTokenClient: (cfg: {
        client_id: string
        scope: string
        callback: (resp: TokenResponse) => void
      }) => TokenClient
      revoke: (token: string, done?: () => void) => void
    }
  }
}
function gis(): Gis | undefined {
  return (window as unknown as { google?: Gis }).google
}

const SESSION_KEY = 'cadence.google.session'

let scriptPromise: Promise<void> | null = null
function loadGis(): Promise<void> {
  if (gis()?.accounts?.oauth2) return Promise.resolve()
  if (scriptPromise) return scriptPromise
  scriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.defer = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('Could not load Google sign-in'))
    document.head.appendChild(s)
  })
  return scriptPromise
}

let client: TokenClient | null = null
async function ensureClient(): Promise<TokenClient> {
  await loadGis()
  if (!client) {
    client = gis()!.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: GOOGLE_SCOPES,
      callback: () => {},
    })
  }
  return client
}

let token: { value: string; expiresAt: number } | null = null

function requestToken(prompt: '' | 'consent'): Promise<string> {
  return ensureClient().then(
    (c) =>
      new Promise<string>((resolve, reject) => {
        c.callback = (resp) => {
          if (resp.error || !resp.access_token) {
            return reject(new Error(resp.error || 'Google sign-in failed'))
          }
          token = {
            value: resp.access_token,
            expiresAt: Date.now() + (resp.expires_in ?? 3600) * 1000,
          }
          localStorage.setItem(SESSION_KEY, '1')
          resolve(resp.access_token)
        }
        c.error_callback = (err) =>
          reject(new Error(err.type || 'Google sign-in failed'))
        c.requestAccessToken({ prompt })
      }),
  )
}

export function hasGoogleSession(): boolean {
  return localStorage.getItem(SESSION_KEY) === '1'
}

/** Interactive connect — shows Google's account chooser / consent. */
export function connectGoogle(): Promise<string> {
  return requestToken('consent')
}

/** A valid access token, refreshing silently when possible. */
export async function getGoogleToken(interactive = false): Promise<string> {
  if (token && token.expiresAt > Date.now() + 60_000) return token.value
  return requestToken(interactive ? 'consent' : '')
}

export function disconnectGoogle(): void {
  const t = token?.value
  token = null
  localStorage.removeItem(SESSION_KEY)
  if (t) gis()?.accounts.oauth2.revoke(t)
}

/** The connected Google account's email (used as its primary calendar id). */
export async function fetchGoogleEmail(): Promise<string | null> {
  try {
    const t = await getGoogleToken()
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${t}` },
    })
    if (!res.ok) return null
    const data = (await res.json()) as { email?: string }
    return data.email ?? null
  } catch {
    return null
  }
}
