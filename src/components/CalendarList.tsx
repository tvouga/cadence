import { Check } from 'lucide-react'
import type { Calendar } from '../providers/types'
import { isHidden, toggleCalendar, useHiddenCalendars } from '../state/settings'

interface CalendarListProps {
  calendars: Calendar[]
  loading: boolean
}

export function CalendarList({ calendars, loading }: CalendarListProps) {
  // Subscribe so toggles re-render the checkmarks.
  useHiddenCalendars()

  const ms = calendars.filter((c) => c.providerId === 'ms')
  const google = calendars.filter((c) => c.providerId === 'google')

  return (
    <div className="px-3 py-2">
      {loading && calendars.length === 0 && (
        <p className="px-2 py-2 text-xs text-ink-faint">Loading calendars…</p>
      )}
      <Group title="Outlook" items={ms} />
      <Group title="Google" items={google} />
    </div>
  )
}

function Group({ title, items }: { title: string; items: Calendar[] }) {
  if (items.length === 0) return null
  return (
    <div className="mb-2">
      <p className="px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
        {title}
      </p>
      <ul className="flex flex-col">
        {items.map((c) => {
          const hidden = isHidden(c.key)
          return (
            <li key={c.key}>
              <button
                onClick={() => toggleCalendar(c.key)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-paper-soft"
                title={hidden ? 'Show' : 'Hide'}
              >
                <span
                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] transition"
                  style={{
                    backgroundColor: hidden ? 'transparent' : c.color,
                    boxShadow: hidden ? `inset 0 0 0 2px ${c.color}` : 'none',
                  }}
                >
                  {!hidden && <Check className="h-3 w-3 text-white" />}
                </span>
                <span
                  className={`min-w-0 flex-1 truncate text-sm ${
                    hidden ? 'text-ink-faint' : 'text-ink-soft'
                  }`}
                >
                  {c.name}
                </span>
                {c.isPrimary && (
                  <span className="shrink-0 text-[10px] font-medium text-ink-faint">
                    Default
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
