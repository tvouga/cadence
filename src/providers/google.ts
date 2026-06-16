import type {
  Calendar,
  CalendarProvider,
  CalEvent,
  EventDraft,
  TimeChange,
} from './types'

const API = 'https://www.googleapis.com/calendar/v3'

interface GCalListItem {
  id: string
  summary: string
  backgroundColor?: string
  accessRole: 'owner' | 'writer' | 'reader' | 'freeBusyReader'
  primary?: boolean
}
interface GEventDateTime {
  dateTime?: string // RFC3339 with offset
  date?: string // all-day (YYYY-MM-DD)
  timeZone?: string
}
interface GEvent {
  id: string
  summary?: string
  start: GEventDateTime
  end: GEventDateTime
  location?: string
  organizer?: { displayName?: string; email?: string }
}

export function createGoogleProvider(
  getToken: () => Promise<string>,
): CalendarProvider {
  async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = await getToken()
    const res = await fetch(path.startsWith('http') ? path : `${API}${path}`, {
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
      throw new Error(`Google: ${detail}`)
    }
    if (res.status === 204) return undefined as T
    const text = await res.text()
    return text ? (JSON.parse(text) as T) : (undefined as T)
  }

  function startIso(dt: GEventDateTime): { iso: string; allDay: boolean } {
    if (dt.date) return { iso: new Date(`${dt.date}T00:00:00`).toISOString(), allDay: true }
    return { iso: new Date(dt.dateTime!).toISOString(), allDay: false }
  }

  return {
    id: 'google',

    async listCalendars(): Promise<Calendar[]> {
      const data = await req<{ items: GCalListItem[] }>(
        '/users/me/calendarList?minAccessRole=reader',
      )
      return (data.items ?? []).map((c) => ({
        key: `google:${c.id}`,
        providerId: 'google',
        id: c.id,
        name: c.summary,
        color: c.backgroundColor || '#16a34a',
        canEdit: c.accessRole === 'owner' || c.accessRole === 'writer',
        isPrimary: Boolean(c.primary),
        owner: c.primary ? undefined : c.id,
      }))
    },

    async listEvents(
      calendar: Calendar,
      startISO: string,
      endISO: string,
    ): Promise<CalEvent[]> {
      const qs = new URLSearchParams({
        timeMin: startISO,
        timeMax: endISO,
        singleEvents: 'true',
        orderBy: 'startTime',
        maxResults: '2500',
      })
      const data = await req<{ items: GEvent[] }>(
        `/calendars/${encodeURIComponent(calendar.id)}/events?${qs}`,
      )
      return (data.items ?? []).map((e) => {
        const s = startIso(e.start)
        const en = startIso(e.end)
        return {
          key: `google:${calendar.id}:${e.id}`,
          providerId: 'google' as const,
          calendarId: calendar.id,
          id: e.id,
          title: e.summary || '(no title)',
          start: s.iso,
          end: en.iso,
          allDay: s.allDay,
          location: e.location,
          color: calendar.color,
          canEdit: calendar.canEdit,
          organizer: e.organizer?.displayName,
        }
      })
    },

    async createEvent(draft: EventDraft): Promise<CalEvent> {
      const base = draft.allDay
        ? {
            summary: draft.title || '(no title)',
            start: { date: draft.start.slice(0, 10) },
            end: { date: draft.end.slice(0, 10) },
          }
        : {
            summary: draft.title || '(no title)',
            start: { dateTime: draft.start },
            end: { dateTime: draft.end },
          }
      const body: Record<string, unknown> = { ...base }
      if (draft.online) {
        body.conferenceData = {
          createRequest: {
            requestId: crypto.randomUUID(),
            conferenceSolutionKey: { type: 'hangoutsMeet' },
          },
        }
      }
      if (draft.attendees?.length) {
        body.attendees = draft.attendees.map((email) => ({ email }))
      }
      const params = new URLSearchParams()
      if (draft.online) params.set('conferenceDataVersion', '1')
      if (draft.attendees?.length) params.set('sendUpdates', 'all')
      const qs = params.toString()
      const e = await req<GEvent>(
        `/calendars/${encodeURIComponent(draft.calendarId)}/events${qs ? `?${qs}` : ''}`,
        { method: 'POST', body: JSON.stringify(body) },
      )
      const s = startIso(e.start)
      const en = startIso(e.end)
      return {
        key: `google:${draft.calendarId}:${e.id}`,
        providerId: 'google',
        calendarId: draft.calendarId,
        id: e.id,
        title: e.summary || draft.title,
        start: s.iso,
        end: en.iso,
        allDay: s.allDay,
        color: '#16a34a',
        canEdit: true,
      }
    },

    async updateEventTime(
      calendarId: string,
      eventId: string,
      change: TimeChange,
    ): Promise<void> {
      const body = change.allDay
        ? {
            start: { date: change.start.slice(0, 10) },
            end: { date: change.end.slice(0, 10) },
          }
        : {
            start: { dateTime: change.start },
            end: { dateTime: change.end },
          }
      await req(
        `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
        { method: 'PATCH', body: JSON.stringify(body) },
      )
    },

    async deleteEvent(calendarId: string, eventId: string): Promise<void> {
      await req(
        `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
        { method: 'DELETE' },
      )
    },
  }
}
