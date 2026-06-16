import { CalendarDays } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { isGoogleConfigured } from '../auth/config'

export function SignIn() {
  const { signInMs, connectGoogle } = useAuth()

  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="w-full max-w-sm animate-pop-in rounded-3xl bg-paper p-8 shadow-soft">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <CalendarDays className="h-7 w-7" />
        </div>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-ink">
          Cadence
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          One calm calendar for Outlook and Google.
        </p>

        <button
          onClick={() => signInMs()}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white transition active:scale-[0.99]"
        >
          Sign in with Microsoft
        </button>

        {isGoogleConfigured && (
          <button
            onClick={() => connectGoogle()}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-paper-sunk px-4 py-3 text-sm font-semibold text-ink-soft transition hover:bg-paper-soft"
          >
            Continue with Google
          </button>
        )}

        <p className="mt-5 text-xs text-ink-faint">
          Cadence acts only as you, through your own accounts. Tokens stay in
          this browser.
        </p>
      </div>
    </div>
  )
}
