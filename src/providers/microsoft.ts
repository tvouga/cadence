import type {
  Calendar,
  CalendarProvider,
  CalEvent,
  EventDraft,
  TimeChange,
} from './types'

const GRAPH = 'https://graph.microsoft.com/v1.0'

// Outlook preset category colours → hex (best-effort; hexColor wins when present).
const PRESET: Record<string, string> = {
  auto: '#4f46e5',
  lightBlue: '#2563eb',
  lightGreen: '#16a34a',
  lightOrange: '#ea580c',
  lightGray: '#6b7280',
  lightYellow: '#ca8a04',
  lightTeal: '#0d9488',
  lightPink: '#db2777',
  lightBrown: '#92400e',
  lightRed: '#dc2626',
  maxColor: '#7c3aed',
}

interface GraphList<T> {
  value: T[]
}
interface GraphCalendar {
  id: string
  name: string
  color?: string
  hexColor?: string
  canEdit?: boolean
  isDefaultCalendar?: boolean
  owner?: { name?: string; address?: string }
}
interface GraphDateTime {
  dateTime: string
  timeZone: string
}
interface GraphEvent {
  id: string
  subject?: string
  start: GraphDateTime
  end: GraphDateTime
  isAllDay?: boolean
  location?: { displayName?: string }
  organizer?: { emailAddress?: { name?: string; address?: string } }
}

/** Graph returns UTC wall time without a Z; make it a real UTC ISO. */
function graphToUtcIso(dt: GraphDateTime): string {
  const s = dt.dateTime
  return s.endsWith('Z') ? s : `${s.split('.')[0]}Z`
}

/** UTC ISO → the {dateTime,timeZone} Graph expects (UTC, no trailing Z). */
function utcIsoToGraph(iso: string): GraphDateTime {
  return { dateTime: iso.replace('Z', ''), timeZone: 'UTC' }
}

export function createMicrosoftProvider(
  getToken: () => Promise<string>,
): CalendarProvider {
  async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = await getToken()
    const res = await fetch(path.startsWith('http') ? path : `${GRAPH}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    })
    if (!res.ok) {
      let detail = res.statusText
      try {
        detail = (await res.json())?.error?.message ?? detail
      } catch {
        /* ignore */
      }
      throw new Error(`Microsoft: ${detail}`)
    }
    if (res.status === 204) return undefined as T
    const text = await res.text()
    return text ? (JSON.parse(text) as T) : (undefined as T)
  }

  function calColor(c: GraphCalendar): string {
    if (c.hexColor && /^#?[0-9a-f]{6}$/i.test(c.hexColor)) {
      return c.hexColor.startsWith('#') ? c.hexColor : `#${c.hexColor}`
    }
    return PRESET[c.color ?? 'auto'] ?? PRESET.auto
  }

  return {
    id: 'ms',

    async listCalendars(): Promise<Calendar[]> {
      const data = await req<GraphList<GraphCalendar>>(
        '/me/calendars?$select=id,name,color,hexColor,canEdit,isDefaultCalendar,owner&$top=100',
      )
      return data.value.map((c) => ({
        key: `ms:${c.id}`,
        providerId: 'ms',
        id: c.id,
        name: c.name,
        color: calColor(c),
        canEdit: c.canEdit ?? true,
        isPrimary: Boolean(c.isDefaultCalendar),
        owner: c.owner?.address,
      }))
    },

    async listEvents(
      calendar: Calendar,
      startISO: string,
      endISO: string,
    ): Promise<CalEvent[]> {
      const qs = new URLSearchParams({
        startDateTime: startISO,
        endDateTime: endISO,
        $select: 'id,subject,start,end,isAllDay,location,organizer',
        $top: '300',
        $orderby: 'start/dateTime',
      })
      const data = await req<GraphList<GraphEvent>>(
        `/me/calendars/${calendar.id}/calendarView?${qs}`,
        { headers: { Prefer: 'outlook.timezone="UTC"' } },
      )
      return data.value.map((e) => ({
        key: `ms:${calendar.id}:${e.id}`,
        providerId: 'ms',
        calendarId: calendar.id,
        id: e.id,
        title: e.subject || '(no title)',
        start: graphToUtcIso(e.start),
        end: graphToUtcIso(e.end),
        allDay: Boolean(e.isAllDay),
        location: e.location?.displayName || undefined,
        color: calendar.color,
        canEdit: calendar.canEdit,
        organizer: e.organizer?.emailAddress?.name,
      }))
    },

    async createEvent(draft: EventDraft): Promise<CalEvent> {
      const body = {
        subject: draft.title || '(no title)',
        start: utcIsoToGraph(draft.start),
        end: utcIsoToGraph(draft.end),
        isAllDay: draft.allDay ?? false,
        ...(draft.online
          ? { isOnlineMeeting: true, onlineMeetingProvider: 'teamsForBusiness' }
          : {}),
        ...(draft.attendees?.length
          ? {
              attendees: draft.attendees.map((address) => ({
                emailAddress: { address },
                type: 'required',
              })),
            }
          : {}),
      }
      const e = await req<GraphEvent>(
        `/me/calendars/${draft.calendarId}/events`,
        { method: 'POST', body: JSON.stringify(body) },
      )
      return {
        key: `ms:${draft.calendarId}:${e.id}`,
        providerId: 'ms',
        calendarId: draft.calendarId,
        id: e.id,
        title: e.subject || draft.title,
        start: graphToUtcIso(e.start),
        end: graphToUtcIso(e.end),
        allDay: Boolean(e.isAllDay),
        color: '#4f46e5',
        canEdit: true,
      }
    },

    async updateEventTime(
      _calendarId: string,
      eventId: string,
      change: TimeChange,
    ): Promise<void> {
      await req(`/me/events/${eventId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          start: utcIsoToGraph(change.start),
          end: utcIsoToGraph(change.end),
          ...(change.allDay !== undefined ? { isAllDay: change.allDay } : {}),
        }),
      })
    },

    async deleteEvent(_calendarId: string, eventId: string): Promise<void> {
      await req(`/me/events/${eventId}`, { method: 'DELETE' })
    },
  }
}
