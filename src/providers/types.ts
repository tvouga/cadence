export type ProviderId = 'ms' | 'google'

/** A calendar the user can see, across either provider. */
export interface Calendar {
  /** Unique within Cadence: `${providerId}:${rawId}`. */
  key: string
  providerId: ProviderId
  id: string // provider-native id
  name: string
  color: string // hex
  canEdit: boolean
  isPrimary: boolean
  /** Owner email for shared / team calendars (undefined when it's yours). */
  owner?: string
}

/** A normalized event. Times are absolute UTC ISO instants. */
export interface CalEvent {
  key: string // `${providerId}:${calendarId}:${id}`
  providerId: ProviderId
  calendarId: string
  id: string
  title: string
  start: string // UTC ISO (with Z)
  end: string // UTC ISO (with Z)
  allDay: boolean
  location?: string
  color: string // resolved from its calendar
  canEdit: boolean
  organizer?: string
}

/** What we send to create a new event. */
export interface EventDraft {
  providerId: ProviderId
  calendarId: string
  title: string
  start: string // UTC ISO
  end: string // UTC ISO
  allDay?: boolean
  /** Attach a video meeting (Teams for Microsoft, Google Meet for Google). */
  online?: boolean
  /** Email addresses to invite. */
  attendees?: string[]
}

/** A change to an existing event's time (move or resize). */
export interface TimeChange {
  start: string // UTC ISO
  end: string // UTC ISO
  allDay?: boolean
}

export interface CalendarProvider {
  id: ProviderId
  listCalendars(): Promise<Calendar[]>
  listEvents(
    calendar: Calendar,
    startISO: string,
    endISO: string,
  ): Promise<CalEvent[]>
  createEvent(draft: EventDraft): Promise<CalEvent>
  updateEventTime(
    calendarId: string,
    eventId: string,
    change: TimeChange,
  ): Promise<void>
  deleteEvent(calendarId: string, eventId: string): Promise<void>
}
