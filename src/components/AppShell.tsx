import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Clock, Loader2, Plus, Sparkles } from 'lucide-react'
import { format } from 'date-fns'
import {
  useCalendars,
  useCalendlyAvailableTimes,
  useCreateEvent,
  useDeleteEvent,
  useEvents,
  useUpdateEventTime,
} from '../data/hooks'
import {
  getOfficeHours,
  setOfficeHours,
  useCalendly,
  useHiddenCalendars,
  useOfficeHours,
  usePrimaryZone,
  useZones,
} from '../state/settings'
import {
  addDays,
  addWeeks,
  dateKeyInTz,
  minutesIntoDay,
  plainKey,
  weekDays,
  zonedToUtc,
} from '../lib/time'
import { mergeSpans } from '../lib/intervals'
import { colorForType } from '../lib/calendly'
import type { CalEvent, Calendar, EventDraft, TimeChange } from '../providers/types'
import { Sidebar } from './Sidebar'
import { WeekView } from './WeekView'
import { CreatePopover } from './CreatePopover'
import { EventDetail } from './EventDetail'
import { ShortcutsHelp } from './ShortcutsHelp'
import { ProposePanel } from './ProposePanel'
import { OfficeHoursModal } from './OfficeHoursModal'

export interface DraftTimes {
  startISO: string
  endISO: string
  point: { x: number; y: number }
}

export interface ProposedSlot {
  id: string
  startISO: string
  endISO: string
}

/** A colored office-hours band, optionally placed in one of several lanes. */
export interface OfficeBand {
  startMin: number
  endMin: number
  color: string
  lane: number
  lanes: number
}

export function AppShell() {
  const [refDate, setRefDate] = useState(() => new Date())
  const [now, setNow] = useState(() => new Date())
  const [draft, setDraft] = useState<DraftTimes | null>(null)
  const [selected, setSelected] = useState<{
    event: CalEvent
    point: { x: number; y: number }
  } | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [ohOpen, setOhOpen] = useState(false)
  const [mode, setMode] = useState<'normal' | 'propose'>('normal')
  const [proposed, setProposed] = useState<ProposedSlot[]>([])
  const [placing, setPlacing] = useState(false)
  // Which calendar new events go on (switchable with number keys 1–9).
  const [newEventCalKey, setNewEventCalKey] = useState<string>()

  const days = useMemo(() => weekDays(refDate), [refDate])
  const primary = usePrimaryZone()
  const zones = useZones()
  const hidden = useHiddenCalendars()
  const officeHours = useOfficeHours()
  const calendly = useCalendly()

  const { data: calendars = [], isLoading: calsLoading } = useCalendars()
  const visible = useMemo(
    () => calendars.filter((c) => !hidden.includes(c.key)),
    [calendars, hidden],
  )
  const editable = useMemo(() => calendars.filter((c) => c.canEdit), [calendars])

  // Keep a live ref of editable calendars for the global key handler, and make
  // sure the chosen new-event calendar always points at a real, writable one.
  const editableRef = useRef<Calendar[]>([])
  editableRef.current = editable
  useEffect(() => {
    if (editable.length === 0) return
    setNewEventCalKey((prev) =>
      prev && editable.some((c) => c.key === prev)
        ? prev
        : (editable.find((c) => c.isPrimary) ?? editable[0]).key,
    )
  }, [editable])

  const [startISO, endISO] = useMemo(() => {
    const d0 = days[0]
    const d7 = addDays(days[6], 1)
    return [
      zonedToUtc(d0.getFullYear(), d0.getMonth() + 1, d0.getDate(), 0, 0, primary).toISOString(),
      zonedToUtc(d7.getFullYear(), d7.getMonth() + 1, d7.getDate(), 0, 0, primary).toISOString(),
    ]
  }, [days, primary])

  const { data: events = [], isFetching } = useEvents(visible, startISO, endISO)

  const calendlyActive =
    officeHours.enabled && officeHours.source === 'calendly' && calendly.connected
  const { data: availTimes = {} } = useCalendlyAvailableTimes(
    startISO,
    endISO,
    calendlyActive,
  )

  // Office-hours bands per day. For Calendly we draw the *real* bookable
  // openings (its API already removes busy time, buffers, etc.) — one colored
  // lane per selected event type. Manual mode draws the configured window.
  const officeHoursBands = useMemo<OfficeBand[][]>(() => {
    if (!officeHours.enabled) return days.map(() => [])
    if (officeHours.source === 'calendly' && calendly.connected) {
      const selected = calendly.selectedTypeUris ?? []
      const types = calendly.eventTypes ?? []
      const lanes = selected.length || 1
      const perDay: OfficeBand[][] = days.map(() => [])
      selected.forEach((uri, lane) => {
        const duration = types.find((t) => t.uri === uri)?.duration ?? 30
        const color = colorForType(types, uri)
        const dayspans: { startMin: number; endMin: number }[][] = days.map(() => [])
        for (const iso of availTimes[uri] ?? []) {
          const s = new Date(iso)
          const idx = days.findIndex((d) => plainKey(d) === dateKeyInTz(s, primary))
          if (idx < 0) continue
          const startMin = minutesIntoDay(s, primary)
          dayspans[idx].push({ startMin, endMin: Math.min(1440, startMin + duration) })
        }
        dayspans.forEach((spans, idx) => {
          for (const sp of mergeSpans(spans)) {
            perDay[idx].push({ ...sp, color, lane, lanes })
          }
        })
      })
      return perDay
    }
    return days.map((day) =>
      officeHours.days.includes(day.getDay())
        ? [
            {
              startMin: officeHours.startMin,
              endMin: officeHours.endMin,
              color: '#4f46e5',
              lane: 0,
              lanes: 1,
            },
          ]
        : [],
    )
  }, [days, officeHours, calendly, primary, availTimes])

  const createEvent = useCreateEvent()
  const updateTime = useUpdateEventTime()
  const deleteEvent = useDeleteEvent()

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])

  function quickCreate() {
    const base = new Date()
    base.setSeconds(0, 0)
    base.setMinutes(base.getMinutes() < 30 ? 30 : 60)
    setDraft({
      startISO: base.toISOString(),
      endISO: new Date(base.getTime() + 60 * 60_000).toISOString(),
      point: { x: window.innerWidth / 2, y: 140 },
    })
  }

  // Single-key shortcuts (ignored while typing).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (
        t &&
        (t.tagName === 'INPUT' ||
          t.tagName === 'TEXTAREA' ||
          t.tagName === 'SELECT' ||
          t.isContentEditable)
      ) {
        if (e.key === 'Escape') (t as HTMLElement).blur()
        return
      }
      // 1–9 pick the calendar new events land on.
      if (e.key >= '1' && e.key <= '9') {
        const cal = editableRef.current[Number(e.key) - 1]
        if (cal) setNewEventCalKey(cal.key)
        return
      }
      switch (e.key) {
        case 't':
        case 'T':
          setRefDate(new Date())
          break
        case 'ArrowLeft':
        case 'p':
        case 'P':
          setRefDate((d) => addWeeks(d, -1))
          break
        case 'ArrowRight':
        case 'n':
        case 'N':
          setRefDate((d) => addWeeks(d, 1))
          break
        case 'c':
        case 'C':
          quickCreate()
          break
        case 'r':
        case 'R':
          setMode((m) => (m === 'propose' ? 'normal' : 'propose'))
          break
        case 'o':
        case 'O': {
          const cur = getOfficeHours()
          setOfficeHours({ ...cur, enabled: !cur.enabled })
          break
        }
        case '?':
          setHelpOpen((v) => !v)
          break
        case 'Escape':
          setHelpOpen(false)
          setDraft(null)
          setSelected(null)
          setOhOpen(false)
          setMode('normal')
          break
        default:
          return
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function commitTime(event: CalEvent, change: TimeChange) {
    updateTime.mutate({
      providerId: event.providerId,
      calendarId: event.calendarId,
      eventId: event.id,
      change,
    })
  }

  async function handleCreate(draftEvent: EventDraft) {
    await createEvent.mutateAsync(draftEvent)
    setDraft(null)
  }

  async function placeHolds(calKey: string) {
    const cal = editable.find((c) => c.key === calKey)
    if (!cal) return
    setPlacing(true)
    try {
      for (const s of proposed) {
        await createEvent.mutateAsync({
          providerId: cal.providerId,
          calendarId: cal.id,
          title: 'Hold',
          start: s.startISO,
          end: s.endISO,
          allDay: false,
        })
      }
      setProposed([])
      setMode('normal')
    } finally {
      setPlacing(false)
    }
  }

  const label = `${format(days[0], 'MMM d')} – ${format(days[6], 'MMM d, yyyy')}`

  return (
    <div className="flex h-full overflow-hidden">
      <Sidebar
        refDate={refDate}
        onPickDay={setRefDate}
        calendars={calendars}
        calsLoading={calsLoading}
        onOpenOfficeHours={() => setOhOpen(true)}
      />

      <main className="flex min-w-0 flex-1 flex-col bg-paper">
        {/* Toolbar */}
        <header className="flex items-center gap-2 border-b border-line px-4 py-3">
          <button
            onClick={() => setRefDate(new Date())}
            className="rounded-lg border border-paper-sunk px-3 py-1.5 text-sm font-medium text-ink-soft transition hover:bg-paper-soft"
          >
            Today
          </button>
          <div className="ml-1 flex items-center">
            <button
              onClick={() => setRefDate((d) => addWeeks(d, -1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition hover:bg-paper-soft"
              aria-label="Previous week"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={() => setRefDate((d) => addWeeks(d, 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition hover:bg-paper-soft"
              aria-label="Next week"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <h1 className="ml-1 text-[15px] font-semibold text-ink">{label}</h1>
          {isFetching && (
            <Loader2 className="h-4 w-4 animate-spin text-ink-faint" />
          )}

          <div className="ml-auto flex items-center gap-1">
            <button
              onClick={() => setMode((m) => (m === 'propose' ? 'normal' : 'propose'))}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                mode === 'propose'
                  ? 'bg-accent text-white'
                  : 'text-ink-soft hover:bg-paper-soft'
              }`}
              title="Propose times (R)"
            >
              <Sparkles className="h-4 w-4" />
              Propose
            </button>
            <button
              onClick={() => setOhOpen(true)}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-ink-soft transition hover:bg-paper-soft"
              title="Office hours"
            >
              <Clock className="h-4 w-4" />
              Office hours
            </button>
            <button
              onClick={() => setHelpOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-sm font-semibold text-ink-muted transition hover:bg-paper-soft"
              title="Keyboard shortcuts (?)"
            >
              ?
            </button>
          </div>
        </header>

        <WeekView
          days={days}
          primary={primary}
          zones={zones}
          events={events}
          now={now}
          mode={mode}
          proposed={proposed}
          officeHoursBands={officeHoursBands}
          onCreate={(s, e, point) => setDraft({ startISO: s, endISO: e, point })}
          onAddProposed={(s, e) =>
            setProposed((p) => [...p, { id: crypto.randomUUID(), startISO: s, endISO: e }])
          }
          onRemoveProposed={(id) =>
            setProposed((p) => p.filter((x) => x.id !== id))
          }
          onCommitTime={commitTime}
          onSelect={(event, point) => setSelected({ event, point })}
        />
      </main>

      {draft && (
        <CreatePopover
          draft={draft}
          calendars={editable}
          primary={primary}
          busy={createEvent.isPending}
          calKey={newEventCalKey}
          onCalKeyChange={setNewEventCalKey}
          onCreate={handleCreate}
          onClose={() => setDraft(null)}
        />
      )}

      {selected && (
        <EventDetail
          event={selected.event}
          point={selected.point}
          primary={primary}
          onDelete={() => {
            deleteEvent.mutate({
              providerId: selected.event.providerId,
              calendarId: selected.event.calendarId,
              eventId: selected.event.id,
            })
            setSelected(null)
          }}
          onClose={() => setSelected(null)}
        />
      )}

      {mode === 'propose' && (
        <ProposePanel
          slots={proposed}
          primary={primary}
          calendars={editable}
          placing={placing}
          onRemove={(id) => setProposed((p) => p.filter((x) => x.id !== id))}
          onClear={() => setProposed([])}
          onPlaceHolds={placeHolds}
          onClose={() => setMode('normal')}
        />
      )}

      {helpOpen && <ShortcutsHelp onClose={() => setHelpOpen(false)} />}
      {ohOpen && <OfficeHoursModal onClose={() => setOhOpen(false)} />}

      {mode === 'normal' && (
        <button
          onClick={quickCreate}
          className="fixed bottom-6 right-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-white shadow-pop transition active:scale-95"
          aria-label="New event"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}
    </div>
  )
}
