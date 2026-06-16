import { useEffect, useReducer, useRef } from 'react'
import { format, isSameDay } from 'date-fns'
import { X } from 'lucide-react'
import type { CalEvent, TimeChange } from '../providers/types'
import type { TzItem } from '../state/settings'
import type { OfficeBand, ProposedSlot } from './AppShell'
import {
  addDays,
  dateKeyInTz,
  minutesIntoDay,
  plainKey,
  railLabel,
  zonedToUtc,
  zoneAbbrev,
} from '../lib/time'

const HOUR_PX = 48
const DAY_HEIGHT = HOUR_PX * 24
const SNAP = 15
const RAIL_COL = 58

interface WeekViewProps {
  days: Date[]
  primary: string
  zones: TzItem[]
  events: CalEvent[]
  now: Date
  mode: 'normal' | 'propose'
  proposed: ProposedSlot[]
  /** Office-hours bands per day column (already in primary-zone minutes). */
  officeHoursBands: OfficeBand[][]
  onCreate: (startISO: string, endISO: string, point: { x: number; y: number }) => void
  onAddProposed: (startISO: string, endISO: string) => void
  onRemoveProposed: (id: string) => void
  onCommitTime: (event: CalEvent, change: TimeChange) => void
  onSelect: (event: CalEvent, point: { x: number; y: number }) => void
}

type Drag =
  | { kind: 'create'; dayIndex: number; aMin: number; bMin: number }
  | {
      kind: 'move'
      event: CalEvent
      durationMin: number
      durationMs: number
      grabOffset: number
      dayIndex: number
      startMin: number
    }
  | {
      kind: 'resize'
      event: CalEvent
      edge: 'start' | 'end'
      dayIndex: number
      startMin: number
      endMin: number
    }

interface Placed {
  event: CalEvent
  startMin: number
  endMin: number
  preview?: 'create' | 'move'
  col: number
  cols: number
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
const snap = (min: number) => clamp(Math.round(min / SNAP) * SNAP, 0, 1440)

export function WeekView({
  days,
  primary,
  zones,
  events,
  now,
  mode,
  proposed,
  officeHoursBands,
  onCreate,
  onAddProposed,
  onRemoveProposed,
  onCommitTime,
  onSelect,
}: WeekViewProps) {
  const gridRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<Drag | null>(null)
  const movedRef = useRef(false)
  const [, force] = useReducer((x) => x + 1, 0)

  // Open scrolled to the morning.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = HOUR_PX * 7
  }, [])

  const railWidth = Math.max(1, zones.length) * RAIL_COL

  function minutesAt(clientY: number): number {
    const rect = gridRef.current!.getBoundingClientRect()
    return snap(((clientY - rect.top) / HOUR_PX) * 60)
  }
  function dayIndexAt(clientX: number): number {
    const rect = gridRef.current!.getBoundingClientRect()
    return clamp(Math.floor((clientX - rect.left) / (rect.width / 7)), 0, 6)
  }

  function attach() {
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }
  function onMove(e: PointerEvent) {
    const d = dragRef.current
    if (!d) return
    movedRef.current = true
    const min = minutesAt(e.clientY)
    if (d.kind === 'create') {
      d.bMin = min
    } else if (d.kind === 'move') {
      d.startMin = clamp(min - d.grabOffset, 0, 1440 - d.durationMin)
      d.dayIndex = dayIndexAt(e.clientX)
    } else if (d.edge === 'end') {
      d.endMin = Math.max(d.startMin + SNAP, min)
    } else {
      d.startMin = Math.min(d.endMin - SNAP, min)
    }
    force()
  }
  function onUp() {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    const d = dragRef.current
    dragRef.current = null
    if (!d) return

    const toIso = (day: Date, min: number) =>
      zonedToUtc(
        day.getFullYear(),
        day.getMonth() + 1,
        day.getDate(),
        Math.floor(min / 60),
        min % 60,
        primary,
      )

    if (d.kind === 'create') {
      const day = days[d.dayIndex]
      let a = Math.min(d.aMin, d.bMin)
      let b = Math.max(d.aMin, d.bMin)
      if (b - a < SNAP) b = Math.min(a + 60, 1440) // a click = 1h default
      const startISO = toIso(day, a).toISOString()
      const endISO = (b >= 1440 ? zonedToUtc(addDays(day, 1).getFullYear(), addDays(day, 1).getMonth() + 1, addDays(day, 1).getDate(), 0, 0, primary) : toIso(day, b)).toISOString()
      if (mode === 'propose') {
        onAddProposed(startISO, endISO)
      } else {
        const rect = gridRef.current!.getBoundingClientRect()
        const colW = rect.width / 7
        onCreate(startISO, endISO, {
          x: rect.left + colW * (d.dayIndex + 0.5),
          y: rect.top + (a / 60) * HOUR_PX,
        })
      }
    } else if (d.kind === 'move') {
      if (movedRef.current) {
        const day = days[d.dayIndex]
        const start = toIso(day, d.startMin)
        const end = new Date(start.getTime() + d.durationMs)
        onCommitTime(d.event, {
          start: start.toISOString(),
          end: end.toISOString(),
        })
      }
    } else {
      const day = days[d.dayIndex]
      onCommitTime(d.event, {
        start: toIso(day, d.startMin).toISOString(),
        end: toIso(day, d.endMin).toISOString(),
      })
    }
    force()
  }

  function startCreate(e: React.PointerEvent, dayIndex: number) {
    if (e.button !== 0) return
    const m = minutesAt(e.clientY)
    movedRef.current = false
    dragRef.current = { kind: 'create', dayIndex, aMin: m, bMin: m }
    attach()
  }
  function startMove(e: React.PointerEvent, p: Placed) {
    e.stopPropagation()
    if (e.button !== 0 || !p.event.canEdit) return
    movedRef.current = false
    const startInstant = new Date(p.event.start)
    const endInstant = new Date(p.event.end)
    dragRef.current = {
      kind: 'move',
      event: p.event,
      durationMin: p.endMin - p.startMin,
      durationMs: endInstant.getTime() - startInstant.getTime(),
      grabOffset: minutesAt(e.clientY) - p.startMin,
      dayIndex: p.col >= 0 ? days.findIndex((d) => plainKey(d) === dateKeyInTz(startInstant, primary)) : 0,
      startMin: p.startMin,
    }
    attach()
  }
  function startResize(e: React.PointerEvent, p: Placed, edge: 'start' | 'end') {
    e.stopPropagation()
    if (e.button !== 0 || !p.event.canEdit) return
    movedRef.current = false
    dragRef.current = {
      kind: 'resize',
      event: p.event,
      edge,
      dayIndex: days.findIndex(
        (d) => plainKey(d) === dateKeyInTz(new Date(p.event.start), primary),
      ),
      startMin: p.startMin,
      endMin: p.endMin,
    }
    attach()
  }

  // --- Build placed timed events per day (including drag previews) ----------
  const perDay: Placed[][] = days.map(() => [])
  const allDayByDay: CalEvent[][] = days.map(() => [])
  const drag = dragRef.current

  for (const ev of events) {
    if (ev.allDay) {
      const idx = days.findIndex(
        (d) => plainKey(d) === dateKeyInTz(new Date(ev.start), primary),
      )
      if (idx >= 0) allDayByDay[idx].push(ev)
      continue
    }
    // Skip the event being moved/resized — we render a live preview instead.
    if (drag && (drag.kind === 'move' || drag.kind === 'resize') && drag.event.key === ev.key) {
      continue
    }
    const s = new Date(ev.start)
    const idx = days.findIndex((d) => plainKey(d) === dateKeyInTz(s, primary))
    if (idx < 0) continue
    const startMin = minutesIntoDay(s, primary)
    const sameDayEnd =
      dateKeyInTz(new Date(ev.end), primary) === dateKeyInTz(s, primary)
    let endMin = sameDayEnd ? minutesIntoDay(new Date(ev.end), primary) : 1440
    if (endMin <= startMin) endMin = Math.min(startMin + 30, 1440)
    perDay[idx].push({ event: ev, startMin, endMin, col: 0, cols: 1 })
  }

  // Inject the drag preview.
  if (drag?.kind === 'move') {
    perDay[drag.dayIndex]?.push({
      event: drag.event,
      startMin: drag.startMin,
      endMin: drag.startMin + drag.durationMin,
      preview: 'move',
      col: 0,
      cols: 1,
    })
  } else if (drag?.kind === 'resize') {
    perDay[drag.dayIndex]?.push({
      event: drag.event,
      startMin: drag.startMin,
      endMin: drag.endMin,
      preview: 'move',
      col: 0,
      cols: 1,
    })
  }

  perDay.forEach((list) => layoutOverlaps(list))

  const createPreview =
    drag?.kind === 'create'
      ? {
          dayIndex: drag.dayIndex,
          a: Math.min(drag.aMin, drag.bMin),
          b: Math.max(drag.aMin, drag.bMin),
        }
      : null

  const nowIdx = days.findIndex(
    (d) => plainKey(d) === dateKeyInTz(now, primary),
  )
  const nowMin = minutesIntoDay(now, primary)

  // Proposed time slots, projected onto their day column.
  const proposedByDay: { slot: ProposedSlot; startMin: number; endMin: number }[][] =
    days.map((day) =>
      proposed.flatMap((s) => {
        const sd = new Date(s.startISO)
        if (plainKey(day) !== dateKeyInTz(sd, primary)) return []
        const startMin = minutesIntoDay(sd, primary)
        const ed = new Date(s.endISO)
        const sameDay = dateKeyInTz(ed, primary) === dateKeyInTz(sd, primary)
        let endMin = sameDay ? minutesIntoDay(ed, primary) : 1440
        if (endMin <= startMin) endMin = Math.min(startMin + 30, 1440)
        return [{ slot: s, startMin, endMin }]
      }),
    )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Header: zone labels + day names */}
      <div className="flex border-b border-line pr-3">
        <div className="flex shrink-0" style={{ width: railWidth }}>
          {zones.map((z, i) => (
            <div
              key={z.id}
              className="flex flex-col items-center justify-end pb-1 pt-2"
              style={{ width: RAIL_COL }}
            >
              <span className="truncate text-[11px] font-semibold text-ink-soft">
                {z.nickname || cityOf(z.id)}
              </span>
              <span className="text-[10px] text-ink-faint">
                {i === 0 ? 'GRID' : zoneAbbrev(z.id)}
              </span>
            </div>
          ))}
        </div>
        <div className="flex flex-1">
          {days.map((day) => {
            const today = isSameDay(day, now)
            return (
              <div
                key={day.toISOString()}
                className="flex flex-1 flex-col items-center py-1.5"
              >
                <span className="text-[11px] font-medium uppercase text-ink-faint">
                  {format(day, 'EEE')}
                </span>
                <span
                  className={`mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm ${
                    today
                      ? 'bg-accent font-semibold text-white'
                      : 'font-medium text-ink-soft'
                  }`}
                >
                  {day.getDate()}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* All-day strip */}
      {allDayByDay.some((l) => l.length > 0) && (
        <div className="flex border-b border-line pr-3">
          <div className="shrink-0 pr-1 text-right text-[10px] text-ink-faint" style={{ width: railWidth }}>
            <span className="pr-2">all-day</span>
          </div>
          <div className="flex flex-1">
            {allDayByDay.map((list, i) => (
              <div key={i} className="flex flex-1 flex-col gap-0.5 p-0.5">
                {list.map((ev) => (
                  <button
                    key={ev.key}
                    onClick={(e) =>
                      onSelect(ev, { x: e.clientX, y: e.clientY })
                    }
                    className="truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium"
                    style={{ backgroundColor: ev.color + '22', color: '#3a3942' }}
                  >
                    {ev.title}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Scrollable grid */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto pr-3">
        <div className="flex" style={{ height: DAY_HEIGHT }}>
          {/* Timezone rail */}
          <div
            className="relative shrink-0 border-r border-line"
            style={{ width: railWidth }}
          >
            {zones.map((z, zi) => (
              <div
                key={z.id}
                className="absolute top-0 h-full border-r border-line/60"
                style={{ left: zi * RAIL_COL, width: RAIL_COL }}
              >
                {Array.from({ length: 24 }, (_, h) => {
                  const instant = zonedToUtc(
                    days[0].getFullYear(),
                    days[0].getMonth() + 1,
                    days[0].getDate(),
                    h,
                    0,
                    primary,
                  )
                  return (
                    <div
                      key={h}
                      className="absolute right-1 -translate-y-1/2 text-[10px] tabular-nums text-ink-faint"
                      style={{ top: h * HOUR_PX }}
                    >
                      {h === 0 ? '' : railLabel(instant, z.id)}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>

          {/* Day columns */}
          <div ref={gridRef} className="relative flex flex-1">
            {/* Hour lines */}
            {Array.from({ length: 24 }, (_, h) => (
              <div
                key={h}
                className="pointer-events-none absolute left-0 right-0 border-t border-line"
                style={{ top: h * HOUR_PX }}
              />
            ))}

            {days.map((day, dayIndex) => (
              <div
                key={day.toISOString()}
                onPointerDown={(e) => startCreate(e, dayIndex)}
                className="relative flex-1 border-r border-line/60"
              >
                {/* Office-hours bands (manual window or Calendly openings,
                    one colored lane per selected booking type) */}
                {officeHoursBands[dayIndex]?.map((band, bi) => (
                  <div
                    key={bi}
                    className="pointer-events-none absolute"
                    style={{
                      top: (band.startMin / 60) * HOUR_PX,
                      height: ((band.endMin - band.startMin) / 60) * HOUR_PX,
                      left: `${(band.lane / band.lanes) * 100}%`,
                      width: `${(1 / band.lanes) * 100}%`,
                      background: `repeating-linear-gradient(45deg, ${hexA(band.color, 0.14)}, ${hexA(band.color, 0.14)} 6px, transparent 6px, transparent 12px)`,
                      borderTop: `1px solid ${hexA(band.color, 0.35)}`,
                      borderBottom: `1px solid ${hexA(band.color, 0.35)}`,
                    }}
                  />
                ))}

                {/* Create preview */}
                {createPreview?.dayIndex === dayIndex && (
                  <div
                    className="pointer-events-none absolute inset-x-1 rounded-lg border border-accent/40 bg-accent/15"
                    style={{
                      top: (Math.min(createPreview.a, createPreview.b) / 60) * HOUR_PX,
                      height:
                        (Math.max(SNAP, Math.abs(createPreview.b - createPreview.a)) / 60) *
                        HOUR_PX,
                    }}
                  />
                )}

                {perDay[dayIndex].map((p) => (
                  <EventBlock
                    key={p.event.key + (p.preview ?? '')}
                    placed={p}
                    onPointerDownBody={(e) => startMove(e, p)}
                    onResize={(e, edge) => startResize(e, p, edge)}
                    onClick={(e) =>
                      !movedRef.current &&
                      onSelect(p.event, { x: e.clientX, y: e.clientY })
                    }
                  />
                ))}

                {/* Proposed time slots */}
                {proposedByDay[dayIndex].map(({ slot, startMin, endMin }) => (
                  <div
                    key={slot.id}
                    className="pointer-events-none absolute inset-x-1 z-30 rounded-lg border-2 border-dashed border-accent bg-accent/15"
                    style={{
                      top: (startMin / 60) * HOUR_PX,
                      height: Math.max(16, ((endMin - startMin) / 60) * HOUR_PX),
                    }}
                  >
                    <span className="px-1.5 text-[11px] font-semibold text-accent">
                      {fmtRange(slot.startISO, slot.endISO)}
                    </span>
                    <button
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => onRemoveProposed(slot.id)}
                      className="pointer-events-auto absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-white/85 text-ink-muted shadow-soft transition hover:text-ink"
                      aria-label="Remove slot"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}

                {/* Now line */}
                {nowIdx === dayIndex && (
                  <div
                    className="pointer-events-none absolute left-0 right-0 z-20 flex items-center"
                    style={{ top: (nowMin / 60) * HOUR_PX }}
                  >
                    <span className="-ml-1 h-2 w-2 rounded-full bg-red-500" />
                    <span className="h-px flex-1 bg-red-500" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function EventBlock({
  placed,
  onPointerDownBody,
  onResize,
  onClick,
}: {
  placed: Placed
  onPointerDownBody: (e: React.PointerEvent) => void
  onResize: (e: React.PointerEvent, edge: 'start' | 'end') => void
  onClick: (e: React.MouseEvent) => void
}) {
  const { event, startMin, endMin, col, cols, preview } = placed
  const top = (startMin / 60) * HOUR_PX
  const height = Math.max(16, ((endMin - startMin) / 60) * HOUR_PX)
  const widthPct = 100 / cols
  return (
    <div
      onPointerDown={onPointerDownBody}
      onClick={onClick}
      className={`absolute overflow-hidden rounded-lg px-1.5 py-0.5 text-left shadow-soft transition ${
        preview ? 'opacity-80 ring-2 ring-accent' : ''
      } ${event.canEdit ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
      style={{
        top,
        height,
        left: `calc(${col * widthPct}% + 2px)`,
        width: `calc(${widthPct}% - 4px)`,
        backgroundColor: event.color + '26',
        borderLeft: `3px solid ${event.color}`,
        color: '#2c2b33',
      }}
    >
      {event.canEdit && (
        <div
          onPointerDown={(e) => onResize(e, 'start')}
          className="absolute inset-x-0 top-0 h-1.5 cursor-ns-resize"
        />
      )}
      <p className="truncate text-[12px] font-semibold leading-tight">
        {event.title}
      </p>
      {height > 30 && (
        <p className="truncate text-[11px] text-ink-muted">
          {fmtRange(event.start, event.end)}
        </p>
      )}
      {event.canEdit && (
        <div
          onPointerDown={(e) => onResize(e, 'end')}
          className="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize"
        />
      )}
    </div>
  )
}

function fmtRange(start: string, end: string): string {
  const f = (iso: string) =>
    new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' }).format(
      new Date(iso),
    )
  return `${f(start)} – ${f(end)}`
}

function cityOf(tz: string): string {
  const part = tz.split('/').pop() ?? tz
  return part.replace(/_/g, ' ')
}

/** #rrggbb + alpha → rgba() string. */
function hexA(hex: string, a: number): string {
  const h = hex.replace('#', '')
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${a})`
}

/** Greedy column assignment for overlapping events within a day. */
function layoutOverlaps(list: Placed[]) {
  list.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin)
  let cluster: Placed[] = []
  let clusterEnd = -1
  const flush = () => {
    const colEnds: number[] = []
    for (const p of cluster) {
      let placed = false
      for (let i = 0; i < colEnds.length; i++) {
        if (p.startMin >= colEnds[i]) {
          colEnds[i] = p.endMin
          p.col = i
          placed = true
          break
        }
      }
      if (!placed) {
        p.col = colEnds.length
        colEnds.push(p.endMin)
      }
    }
    for (const p of cluster) p.cols = colEnds.length
    cluster = []
    clusterEnd = -1
  }
  for (const p of list) {
    if (cluster.length && p.startMin >= clusterEnd) flush()
    cluster.push(p)
    clusterEnd = Math.max(clusterEnd, p.endMin)
  }
  flush()
}
