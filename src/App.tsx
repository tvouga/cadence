import { useAuth } from './auth/AuthContext'
import { isMsConfigured } from './auth/config'
import { SignIn } from './components/SignIn'
import { AppShell } from './components/AppShell'
import { Loader2 } from 'lucide-react'

export default function App() {
  const { ready, signedIn } = useAuth()

  if (!isMsConfigured) return <SetupNeeded />

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center text-ink-faint">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    )
  }

  return signedIn ? <AppShell /> : <SignIn />
}

function SetupNeeded() {
  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="max-w-md rounded-2xl bg-paper p-6 shadow-soft">
        <h1 className="text-lg font-semibold text-ink">Cadence needs setup</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Add your Azure app <code>VITE_AZURE_CLIENT_ID</code> (and optionally{' '}
          <code>VITE_GOOGLE_CLIENT_ID</code>) to a <code>.env</code> file, then
          restart the dev server. See the README for the 2-minute setup.
        </p>
      </div>
    </div>
  )
}
