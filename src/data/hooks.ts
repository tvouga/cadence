import { useMemo } from 'react'
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import { useCalendly } from '../state/settings'
import { fetchAvailableTimes } from '../lib/calendly'
import { createMicrosoftProvider } from '../providers/microsoft'
import { createGoogleProvider } from '../providers/google'
import type {
  Calendar,
  CalendarProvider,
  CalEvent,
  EventDraft,
  ProviderId,
  TimeChange,
} from '../providers/types'

/** Build the set of active providers from connected accounts. */
function useProviders(): Record<string, CalendarProvider> {
  const { account, googleConnected, getMsToken, getGoogleToken } = useAuth()
  return useMemo(() => {
    const map: Record<string, CalendarProvider> = {}
    if (account) map.ms = createMicrosoftProvider(getMsToken)
    if (googleConnected) map.google = createGoogleProvider(getGoogleToken)
    return map
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account, googleConnected])
}

export function useCalendars() {
  const providers = useProviders()
  const ids = Object.keys(providers).sort().join(',')
  return useQuery({
    queryKey: ['calendars', ids],
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Calendar[]> => {
      const lists = await Promise.all(
        Object.values(providers).map((p) =>
          p.listCalendars().catch((e) => {
            console.error('[calendars]', e)
            return [] as Calendar[]
          }),
        ),
      )
      // Primary calendars first, then alphabetical.
      return lists
        .flat()
        .sort(
          (a, b) =>
            Number(b.isPrimary) - Number(a.isPrimary) ||
            a.name.localeCompare(b.name),
        )
    },
  })
}

export function useEvents(
  calendars: Calendar[],
  startISO: string,
  endISO: string,
) {
  const providers = useProviders()
  const calKeys = calendars.map((c) => c.key).join(',')
  return useQuery({
    queryKey: ['events', startISO, endISO, calKeys],
    enabled: calendars.length > 0,
    placeholderData: (prev) => prev,
    queryFn: async (): Promise<CalEvent[]> => {
      const lists = await Promise.all(
        calendars.map((cal) => {
          const p = providers[cal.providerId]
          if (!p) return Promise.resolve([] as CalEvent[])
          return p.listEvents(cal, startISO, endISO).catch((e) => {
            console.error('[events]', cal.name, e)
            return [] as CalEvent[]
          })
        }),
      )
      return lists.flat()
    },
  })
}

/**
 * Calendly's real bookable start times for the visible week, per selected event
 * type. Clamped to the API's rules: start must be in the future and the range
 * can't exceed 7 days, so past weeks simply return nothing.
 */
export function useCalendlyAvailableTimes(
  startISO: string,
  endISO: string,
  enabled: boolean,
) {
  const cal = useCalendly()
  const selected = cal.selectedTypeUris ?? []
  return useQuery({
    queryKey: ['calendly-times', [...selected].sort().join(','), startISO, endISO],
    enabled: enabled && cal.connected && selected.length > 0,
    staleTime: 60_000,
    queryFn: async (): Promise<Record<string, string[]>> => {
      const now = new Date()
      let start = new Date(startISO)
      if (start < now) start = new Date(now.getTime() + 60_000)
      const weekEnd = new Date(endISO)
      const maxEnd = new Date(start.getTime() + 7 * 24 * 3600 * 1000 - 1000)
      const end = weekEnd < maxEnd ? weekEnd : maxEnd
      if (end <= start) return {}
      const entries = await Promise.all(
        selected.map(async (uri) => {
          try {
            const times = await fetchAvailableTimes(
              cal.token,
              uri,
              start.toISOString(),
              end.toISOString(),
            )
            return [uri, times] as const
          } catch (e) {
            console.error('[calendly]', e)
            return [uri, [] as string[]] as const
          }
        }),
      )
      return Object.fromEntries(entries)
    },
  })
}

export function useCreateEvent() {
  const providers = useProviders()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (draft: EventDraft) => {
      const p = providers[draft.providerId]
      if (!p) throw new Error('That account is not connected')
      return p.createEvent(draft)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['events'] }),
  })
}

export function useUpdateEventTime() {
  const providers = useProviders()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      providerId: ProviderId
      calendarId: string
      eventId: string
      change: TimeChange
    }) => {
      const p = providers[input.providerId]
      if (!p) throw new Error('That account is not connected')
      return p.updateEventTime(input.calendarId, input.eventId, input.change)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['events'] }),
  })
}

export function useDeleteEvent() {
  const providers = useProviders()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      providerId: ProviderId
      calendarId: string
      eventId: string
    }) => {
      const p = providers[input.providerId]
      if (!p) throw new Error('That account is not connected')
      return p.deleteEvent(input.calendarId, input.eventId)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['events'] }),
  })
}
