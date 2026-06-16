import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, ChevronDown, Loader2, Video } from 'lucide-react'
import type { Calendar, EventDraft } from '../providers/types'
import type { DraftTimes } from './AppShell'
import { useAuth } from '../auth/AuthContext'
import { searchPeople, type Person } from '../lib/people'
import { AttendeeField } from './AttendeeField'

interface CreatePopoverProps {
  draft: DraftTimes
  calendars: Calendar[] // editable only
  primary: string
  busy: boolean
  /** Selected calendar key (controlled by the parent so 1–9 work live). */
  calKey?: string
  onCalKeyChange: (key: string) => void
  onCreate: (draft: EventDraft) => void
  onClose: () => void
}

export function CreatePopover({
  draft,
  calendars,
  primary,
  busy,
  calKey,
  onCalKeyChange,
  onCreate,
  onClose,
}: CreatePopoverProps) {
  const { getPeopleToken } = useAuth()
  const [title, setTitle] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [online, setOnline] = useState(false)
  const [attendees, setAttendees] = useState<string[]>([])

  const searchAttendees = useCallback(
    async (q: string): Promise<Person[]> => {
      const token = await getPeopleToken()
      if (!token) return []
      return searchPeople(token, q)
    },
    [getPeopleToken],
  )
  const cal =
    calendars.find((c) => c.key === calKey) ??
    calendars.find((c) => c.isPrimary) ??
    calendars[0]
  const meetingLabel = cal?.providerId === 'google' ? 'Google Meet' : 'Teams meeting'

  // While the popup is open, number keys 1–9 switch calendar (captured before
  // they can type into the title). Note: digits won't type into the title here.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      // Let digits type normally in fields that opt out (e.g. the attendee box,
      // where emails contain numbers).
      const ae = document.activeElement as HTMLElement | null
      if (ae?.getAttribute('data-allow-digits') === 'true') return
      if (e.key >= '1' && e.key <= '9') {
        const c = calendars[Number(e.key) - 1]
        if (c) {
          e.preventDefault()
          e.stopPropagation()
          onCalKeyChange(c.key)
        }
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [calendars, onCalKeyChange])

  const when = useMemo(() => {
    const d = (iso: string, opts: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat([], { timeZone: primary, ...opts }).format(
        new Date(iso),
      )
    const day = d(draft.startISO, { weekday: 'short', month: 'short', day: 'numeric' })
    const t = (iso: string) => d(iso, { hour: 'numeric', minute: '2-digit' })
    return `${day} · ${t(draft.startISO)} – ${t(draft.endISO)}`
  }, [draft, primary])

  const left = Math.min(Math.max(draft.point.x - 150, 12), window.innerWidth - 312)
  const top = Math.min(Math.max(draft.point.y - 20, 12), window.innerHeight - 250)

  function submit() {
    if (!cal || busy) return
    onCreate({
      providerId: cal.providerId,
      calendarId: cal.id,
      title: title.trim(),
      start: draft.startISO,
      end: draft.endISO,
      allDay: false,
      online,
      attendees: attendees.length ? attendees : undefined,
    })
  }

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div
        className="fixed z-50 w-[300px] animate-pop-in rounded-2xl bg-paper p-3 shadow-pop"
        style={{ left, top }}
      >
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit()
            if (e.key === 'Escape') onClose()
          }}
          placeholder="Add title"
          className="w-full border-b border-line bg-transparent px-1 pb-2 text-[15px] font-medium text-ink outline-none placeholder:text-ink-faint"
        />

        <p className="px-1 pt-2 text-xs text-ink-muted">{when}</p>

        {/* Calendar picker */}
        <div className="relative mt-2">
          {cal ? (
            <button
              onClick={() => setPickerOpen((v) => !v)}
              className="flex w-full items-center gap-2 rounded-lg bg-paper-soft px-2.5 py-2 text-left text-sm transition hover:bg-paper-sunk"
            >
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: cal.color }}
              />
              <span className="min-w-0 flex-1 truncate text-ink-soft">
                {cal.name}
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-ink-faint" />
            </button>
          ) : (
            <p className="rounded-lg bg-paper-soft px-2.5 py-2 text-sm text-ink-faint">
              No writable calendar available.
            </p>
          )}

          {pickerOpen && (
            <div className="absolute left-0 right-0 top-full z-10 mt-1 max-h-52 overflow-y-auto rounded-xl bg-paper p-1 shadow-pop">
              {calendars.map((c, i) => (
                <button
                  key={c.key}
                  onClick={() => {
                    onCalKeyChange(c.key)
                    setPickerOpen(false)
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition hover:bg-paper-soft"
                >
                  {i < 9 && (
                    <kbd className="flex h-4 w-4 shrink-0 items-center justify-center rounded border border-paper-sunk bg-paper-soft text-[10px] font-medium text-ink-faint">
                      {i + 1}
                    </kbd>
                  )}
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: c.color }}
                  />
                  <span className="min-w-0 flex-1 truncate text-ink-soft">
                    {c.name}
                  </span>
                  {c.key === cal?.key && (
                    <Check className="h-4 w-4 shrink-0 text-accent" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Attendees */}
        <div className="mt-2">
          <AttendeeField
            value={attendees}
            onChange={setAttendees}
            search={searchAttendees}
          />
        </div>

        {/* Video meeting toggle */}
        <button
          onClick={() => setOnline((v) => !v)}
          className="mt-2 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition hover:bg-paper-soft"
        >
          <Video
            className={`h-4 w-4 shrink-0 ${online ? 'text-accent' : 'text-ink-faint'}`}
          />
          <span className="flex-1 text-ink-soft">{meetingLabel}</span>
          <span
            className={`relative h-5 w-9 shrink-0 rounded-full transition ${
              online ? 'bg-accent' : 'bg-paper-sunk'
            }`}
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-soft transition-all ${
                online ? 'left-[18px]' : 'left-0.5'
              }`}
            />
          </span>
        </button>

        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink-muted transition hover:bg-paper-soft"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={!cal || busy}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-1.5 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Create
          </button>
        </div>
      </div>
    </>
  )
}
