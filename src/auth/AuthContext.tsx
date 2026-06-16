import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  InteractionRequiredAuthError,
  type AccountInfo,
} from '@azure/msal-browser'
import { msalInstance, loginRequest, GRAPH_SCOPES, PEOPLE_SCOPES } from './config'
import {
  connectGoogle as gConnect,
  disconnectGoogle as gDisconnect,
  fetchGoogleEmail,
  getGoogleToken as gGetToken,
  hasGoogleSession,
} from './google'
import { isGoogleConfigured } from './config'

interface AuthState {
  ready: boolean
  /** Signed in to at least one provider. */
  signedIn: boolean

  // Microsoft
  account: AccountInfo | null
  signInMs: () => Promise<void>
  signOutMs: () => void
  getMsToken: () => Promise<string>
  /** Silent-only token for contact search; null if People.Read isn't granted. */
  getPeopleToken: () => Promise<string | null>

  // Google
  googleConnected: boolean
  googleEmail: string | null
  connectGoogle: () => Promise<void>
  disconnectGoogle: () => void
  getGoogleToken: () => Promise<string>
}

const AuthCtx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<AccountInfo | null>(null)
  const [ready, setReady] = useState(false)
  const [googleConnected, setGoogleConnected] = useState(false)
  const [googleEmail, setGoogleEmail] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    msalInstance
      .initialize()
      .then(() =>
        msalInstance.handleRedirectPromise({ navigateToLoginRequestUrl: false }),
      )
      .then((result) => {
        if (cancelled) return
        const acct =
          result?.account ??
          msalInstance.getActiveAccount() ??
          msalInstance.getAllAccounts()[0] ??
          null
        if (acct) msalInstance.setActiveAccount(acct)
        setAccount(acct)
      })
      .catch((e) => console.error('[auth] init failed', e))
      .finally(() => {
        if (!cancelled) setReady(true)
      })

    // Restore a previous Google connection silently. Connection is confirmed by
    // a successful silent token (not by the email lookup, which can lag).
    if (isGoogleConfigured && hasGoogleSession()) {
      gGetToken(false)
        .then(() => {
          if (cancelled) return
          setGoogleConnected(true)
          return fetchGoogleEmail().then((email) => {
            if (!cancelled && email) setGoogleEmail(email)
          })
        })
        .catch(() => {
          /* session expired or revoked — stay disconnected */
        })
    }

    return () => {
      cancelled = true
    }
  }, [])

  const signInMs = useCallback(async () => {
    await msalInstance.loginRedirect(loginRequest)
  }, [])

  const signOutMs = useCallback(async () => {
    const acct = msalInstance.getActiveAccount() ?? undefined
    setAccount(null)
    await msalInstance.logoutRedirect({ account: acct })
  }, [])

  const getMsToken = useCallback(async () => {
    const acct = msalInstance.getActiveAccount()
    if (!acct) throw new Error('Not signed in')
    try {
      const res = await msalInstance.acquireTokenSilent({
        scopes: GRAPH_SCOPES,
        account: acct,
      })
      return res.accessToken
    } catch (err) {
      if (err instanceof InteractionRequiredAuthError) {
        await msalInstance.acquireTokenRedirect({ scopes: GRAPH_SCOPES })
        return ''
      }
      throw err
    }
  }, [])

  const getPeopleToken = useCallback(async (): Promise<string | null> => {
    const acct = msalInstance.getActiveAccount()
    if (!acct) return null
    try {
      const res = await msalInstance.acquireTokenSilent({
        scopes: PEOPLE_SCOPES,
        account: acct,
      })
      return res.accessToken
    } catch {
      return null // scope not consented — autocomplete just stays off
    }
  }, [])

  const connectGoogle = useCallback(async () => {
    await gConnect()
    const email = await fetchGoogleEmail()
    setGoogleEmail(email)
    setGoogleConnected(true)
  }, [])

  const disconnectGoogle = useCallback(() => {
    gDisconnect()
    setGoogleConnected(false)
    setGoogleEmail(null)
  }, [])

  const getGoogleToken = useCallback(() => gGetToken(), [])

  const value = useMemo<AuthState>(
    () => ({
      ready,
      signedIn: Boolean(account) || googleConnected,
      account,
      signInMs,
      signOutMs,
      getMsToken,
      getPeopleToken,
      googleConnected,
      googleEmail,
      connectGoogle,
      disconnectGoogle,
      getGoogleToken,
    }),
    [
      ready,
      account,
      googleConnected,
      googleEmail,
      signInMs,
      signOutMs,
      getMsToken,
      getPeopleToken,
      connectGoogle,
      disconnectGoogle,
      getGoogleToken,
    ],
  )

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthCtx)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
