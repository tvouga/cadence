import { Clock, MapPin, Trash2, User, X } from 'lucide-react'
import type { CalEvent } from '../providers/types'

interface EventDetailProps {
  event: CalEvent
  point: { x: number; y: number }
  primary: string
  onDelete: () => void
  onClose: () => void
}

export function EventDetail({
  event,
  point,
  primary,
  onDelete,
  onClose,
}: EventDetailProps) {
  const left = Math.min(Math.max(point.x - 150, 12), window.innerWidth - 312)
  const top = Math.min(Math.max(point.y - 20, 12), window.innerHeight - 230)

  const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat([], { timeZone: primary, ...opts }).format(
      new Date(iso),
    )
  const when = event.allDay
    ? fmt(event.start, { weekday: 'long', month: 'long', day: 'numeric' }) +
      ' · All day'
    : `${fmt(event.start, { weekday: 'long', month: 'short', day: 'numeric' })} · ${fmt(
        event.start,
        { hour: 'numeric', minute: '2-digit' },
      )} – ${fmt(event.end, { hour: 'numeric', minute: '2-digit' })}`

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div
        className="fixed z-50 w-[300px] animate-pop-in rounded-2xl bg-paper p-4 shadow-pop"
        style={{ left, top }}
      >
        <div className="flex items-start gap-2">
          <span
            className="mt-1 h-3 w-3 shrink-0 rounded-full"
            style={{ backgroundColor: event.color }}
          />
          <h3 className="min-w-0 flex-1 text-[15px] font-semibold text-ink">
            {event.title}
          </h3>
          <button
            onClick={onClose}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-muted transition hover:bg-paper-soft"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 space-y-2 text-sm text-ink-soft">
          <Row icon={<Clock className="h-4 w-4 text-ink-faint" />}>{when}</Row>
          {event.location && (
            <Row icon={<MapPin className="h-4 w-4 text-ink-faint" />}>
              {event.location}
            </Row>
          )}
          {event.organizer && (
            <Row icon={<User className="h-4 w-4 text-ink-faint" />}>
              {event.organizer}
            </Row>
          )}
        </div>

        {event.canEdit && (
          <div className="mt-4 flex justify-end border-t border-line pt-3">
            <button
              onClick={onDelete}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          </div>
        )}
      </div>
    </>
  )
}

function Row({
  icon,
  children,
}: {
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span className="min-w-0">{children}</span>
    </div>
  )
}
