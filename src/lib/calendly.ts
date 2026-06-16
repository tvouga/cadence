/**
 * Calendly API v2 — read the signed-in user's recurring availability schedule
 * so Cadence can draw the *real* office-hours band (and grab the booking link).
 *
 * Auth is a Personal Access Token the user pastes in. Calendly's API sends CORS
 * headers (it reflects the Origin), so this works straight from the browser.
 */

const API = 'https://api.calendly.com'

const WEEKDAY: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
}

export interface Interval {
  from: number // minutes from midnight
  to: number
}

export interface CalendlyAvailability {
  userUri: string
  userName: string
  schedulingUrl: string
  scheduleName: string
  timezone: string
  /** weekday (0=Sun…6=Sat) → availability intervals (in `timezone`). */
  byWeekday: Record<number, Interval[]>
}

export interface CalendlyEventType {
  uri: string
  name: string
  duration: number // minutes
  schedulingUrl: string
}

/** Distinct colors auto-assigned to event types (by their order on the account). */
export const TYPE_COLORS = [
  '#4f46e5',
  '#16a34a',
  '#ea580c',
  '#db2777',
  '#0d9488',
  '#7c3aed',
  '#ca8a04',
  '#2563eb',
]

export function colorForType(
  eventTypes: CalendlyEventType[],
  uri: string,
): string {
  const i = eventTypes.findIndex((t) => t.uri === uri)
  return TYPE_COLORS[(i < 0 ? 0 : i) % TYPE_COLORS.length]
}

interface MeResponse {
  resource: {
    uri: string
    name: string
    scheduling_url: string
    timezone?: string
  }
}
interface SchedulesResponse {
  collection: {
    name: string
    default?: boolean
    timezone?: string
    rules: {
      type: string
      wday?: string
      intervals?: { from: string; to: string }[]
    }[]
  }[]
}

function hhmmToMin(s: string): number {
  const [h, m] = s.split(':').map(Number)
  return h * 60 + (m || 0)
}

async function get<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) {
    let detail = res.statusText
    try {
      const body = await res.json()
      detail = body?.message || body?.title || detail
    } catch {
      /* ignore */
    }
    if (res.status === 401) detail = 'Invalid or expired token'
    throw new Error(`Calendly: ${detail}`)
  }
  return (await res.json()) as T
}

export async function fetchCalendlyAvailability(
  token: string,
): Promise<CalendlyAvailability> {
  const me = await get<MeResponse>('/users/me', token)
  const userUri = me.resource.uri

  const scheds = await get<SchedulesResponse>(
    `/user_availability_schedules?user=${encodeURIComponent(userUri)}`,
    token,
  )
  const list = scheds.collection ?? []
  const sched = list.find((s) => s.default) ?? list[0]

  const byWeekday: Record<number, Interval[]> = {}
  for (const rule of sched?.rules ?? []) {
    if (rule.type === 'wday' && rule.wday && rule.wday in WEEKDAY) {
      const day = WEEKDAY[rule.wday]
      const intervals = (rule.intervals ?? []).map((iv) => ({
        from: hhmmToMin(iv.from),
        to: hhmmToMin(iv.to),
      }))
      if (intervals.length) byWeekday[day] = intervals
    }
  }

  return {
    userUri,
    userName: me.resource.name,
    schedulingUrl: me.resource.scheduling_url,
    scheduleName: sched?.name ?? 'Availability',
    timezone: sched?.timezone || me.resource.timezone || 'UTC',
    byWeekday,
  }
}

/** The user's active, public event types (each has its own duration/buffers). */
export async function fetchEventTypes(
  token: string,
  userUri: string,
): Promise<CalendlyEventType[]> {
  const data = await get<{
    collection: {
      uri: string
      name: string
      duration: number
      scheduling_url: string
      active: boolean
    }[]
  }>(`/event_types?user=${encodeURIComponent(userUri)}&active=true&count=100`, token)
  return (data.collection ?? []).map((e) => ({
    uri: e.uri,
    name: e.name,
    duration: e.duration,
    schedulingUrl: e.scheduling_url,
  }))
}

/**
 * The real bookable start times for an event type in [startISO, endISO].
 * Calendly enforces: start must be in the future and the range ≤ 7 days.
 * Returns UTC ISO start instants (each slot is `duration` minutes long).
 */
export async function fetchAvailableTimes(
  token: string,
  eventTypeUri: string,
  startISO: string,
  endISO: string,
): Promise<string[]> {
  const qs = new URLSearchParams({
    event_type: eventTypeUri,
    start_time: startISO,
    end_time: endISO,
  })
  const data = await get<{
    collection: { status: string; start_time: string }[]
  }>(`/event_type_available_times?${qs}`, token)
  return (data.collection ?? [])
    .filter((s) => s.status === 'available')
    .map((s) => s.start_time)
}
