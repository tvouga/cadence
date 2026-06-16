import { useState } from 'react'
import { Clock, Globe, LogOut, Plus } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { isGoogleConfigured } from '../auth/config'
import type { Calendar } from '../providers/types'
import { MiniMonth } from './MiniMonth'
import { CalendarList } from './CalendarList'
import { TimezoneManager } from './TimezoneManager'

interface SidebarProps {
  refDate: Date
  onPickDay: (day: Date) => void
  calendars: Calendar[]
  calsLoading: boolean
  onOpenOfficeHours: () => void
}

export function Sidebar({
  refDate,
  onPickDay,
  calendars,
  calsLoading,
  onOpenOfficeHours,
}: SidebarProps) {
  const {
    account,
    googleConnected,
    googleEmail,
    connectGoogle,
    disconnectGoogle,
    signOutMs,
  } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [tzOpen, setTzOpen] = useState(false)

  const msEmail = account?.username ?? ''

  return (
    <aside className="flex w-[300px] shrink-0 flex-col border-r border-line bg-paper-soft">
      {/* Account header */}
      <div className="relative flex items-center gap-2 px-4 py-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent">
          {(msEmail || googleEmail || 'C')[0]?.toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">Cadence</p>
          <p className="truncate text-xs text-ink-faint">
            {msEmail || googleEmail}
          </p>
        </div>
        <button
          onClick={() => setMenuOpen((v) => !v)}
          className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-paper-sunk"
          aria-label="Account menu"
        >
          <LogOut className="h-4 w-4" />
        </button>

        {menuOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-3 top-14 z-20 w-56 animate-pop-in rounded-xl bg-paper p-1 shadow-pop">
              {account && (
                <button
                  onClick={() => {
                    setMenuOpen(false)
                    signOutMs()
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-soft transition hover:bg-paper-soft"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out Microsoft
                </button>
              )}
              {googleConnected ? (
                <button
                  onClick={() => {
                    setMenuOpen(false)
                    disconnectGoogle()
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-soft transition hover:bg-paper-soft"
                >
                  <LogOut className="h-4 w-4" />
                  Disconnect Google
                </button>
              ) : (
                isGoogleConfigured && (
                  <button
                    onClick={() => {
                      setMenuOpen(false)
                      connectGoogle()
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-soft transition hover:bg-paper-soft"
                  >
                    <Plus className="h-4 w-4" />
                    Connect Google
                  </button>
                )
              )}
            </div>
          </>
        )}
      </div>

      <MiniMonth refDate={refDate} onPick={onPickDay} />

      <div className="mt-1 flex-1 overflow-y-auto border-t border-line">
        <CalendarList calendars={calendars} loading={calsLoading} />
      </div>

      {/* Footer */}
      <div className="border-t border-line p-2">
        <button
          onClick={() => setTzOpen(true)}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink-soft transition hover:bg-paper-sunk"
        >
          <Globe className="h-4 w-4" />
          Timezones
        </button>
        <button
          onClick={onOpenOfficeHours}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink-soft transition hover:bg-paper-sunk"
        >
          <Clock className="h-4 w-4" />
          Office hours
        </button>
      </div>

      {tzOpen && <TimezoneManager onClose={() => setTzOpen(false)} />}
    </aside>
  )
}
