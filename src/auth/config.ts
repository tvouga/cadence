import {
  PublicClientApplication,
  type Configuration,
  LogLevel,
} from '@azure/msal-browser'

const clientId = import.meta.env.VITE_AZURE_CLIENT_ID as string | undefined
const authoritySegment =
  (import.meta.env.VITE_AZURE_AUTHORITY as string | undefined) || 'organizations'

/** True when Microsoft sign-in has been configured. */
export const isMsConfigured = Boolean(clientId)

/** Google OAuth Web client ID (optional — blank means Microsoft-only). */
export const GOOGLE_CLIENT_ID =
  (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || ''
export const isGoogleConfigured = Boolean(GOOGLE_CLIENT_ID)

/**
 * Microsoft Graph delegated scopes Cadence needs:
 *   - Calendars.ReadWrite         : read/write the user's calendars + events
 *   - Calendars.ReadWrite.Shared  : calendars colleagues shared with the user
 *   - User.Read                   : the signed-in user's name + email
 *   - offline_access              : stay signed in
 */
export const GRAPH_SCOPES = [
  'User.Read',
  'Calendars.ReadWrite',
  'Calendars.ReadWrite.Shared',
  'offline_access',
]

/**
 * Optional scope for contact autocomplete (/me/people). Requested at sign-in,
 * but never forced: if it isn't granted, the attendee field still works by
 * typing full email addresses — it just won't suggest names.
 */
export const PEOPLE_SCOPES = ['People.Read']

/**
 * Google scopes: full Calendar read/write (create + move events) plus
 * openid/email so we can read which account connected.
 */
export const GOOGLE_SCOPES =
  'openid email https://www.googleapis.com/auth/calendar'

export const loginRequest = {
  scopes: [...GRAPH_SCOPES, ...PEOPLE_SCOPES],
  prompt: 'select_account',
}

const msalConfig: Configuration = {
  auth: {
    clientId: clientId ?? 'unconfigured',
    authority: `https://login.microsoftonline.com/${authoritySegment}`,
    redirectUri: window.location.origin,
    postLogoutRedirectUri: window.location.origin,
  },
  cache: {
    cacheLocation: 'localStorage',
  },
  system: {
    loggerOptions: {
      logLevel: LogLevel.Warning,
      loggerCallback: (level, message) => {
        if (level === LogLevel.Error) console.error('[msal]', message)
      },
      piiLoggingEnabled: false,
    },
  },
}

export const msalInstance = new PublicClientApplication(msalConfig)
