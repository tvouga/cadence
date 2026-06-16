import { addDays, addWeeks, startOfWeek } from 'date-fns'

/**
 * Timezone math without extra deps — everything is built on Intl + UTC instants.
 *
 * The week grid is anchored to a single *display* timezone. Events are absolute
 * instants (UTC ISO); we project them into the display zone to position them,
 * and the left rail shows the same horizontal hour lines labelled in any number
 * of other zones.
 */

/** Minutes that `timeZone` is ahead of UTC at the given instant (handles DST). */
export function tzOffsetMinutes(instant: Date, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  const parts = dtf.formatToParts(instant)
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value)
  const asUTC = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  )
  return (asUTC - instant.getTime()) / 60000
}

/** A wall-clock time *in* `timeZone` → the matching UTC instant. */
export function zonedToUtc(
  y: number,
  m: number,
  d: number,
  h: number,
  min: number,
  timeZone: string,
): Date {
  const guess = Date.UTC(y, m - 1, d, h, min)
  const off1 = tzOffsetMinutes(new Date(guess), timeZone)
  let ms = guess - off1 * 60000
  const off2 = tzOffsetMinutes(new Date(ms), timeZone)
  if (off2 !== off1) ms = guess - off2 * 60000
  return new Date(ms)
}

export interface ZonedParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

/** Break an instant into its wall-clock parts in `timeZone`. */
export function partsInTz(instant: Date, timeZone: string): ZonedParts {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  const parts = dtf.formatToParts(instant)
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value)
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
  }
}

/** Minutes from midnight (0–1440) for an instant, in `timeZone`. */
export function minutesIntoDay(instant: Date, timeZone: string): number {
  const p = partsInTz(instant, timeZone)
  return p.hour * 60 + p.minute
}

/** Stable date key (Y-M-D) for an instant in `timeZone`. */
export function dateKeyInTz(instant: Date, timeZone: string): string {
  const p = partsInTz(instant, timeZone)
  return `${p.year}-${p.month}-${p.day}`
}

/** Y-M-D key for a plain local Date (used for grid day columns). */
export function plainKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

/** Format an instant's clock time in a zone, e.g. "9:00 AM". */
export function formatClock(
  instant: Date,
  timeZone: string,
  opts: Intl.DateTimeFormatOptions = {},
): string {
  return new Intl.DateTimeFormat([], {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
    ...opts,
  }).format(instant)
}

/** Short label for the timezone rail at a given instant ("5 PM", "2:30"). */
export function railLabel(instant: Date, timeZone: string): string {
  const p = partsInTz(instant, timeZone)
  const h12 = p.hour % 12 === 0 ? 12 : p.hour % 12
  const ampm = p.hour < 12 ? 'AM' : 'PM'
  return p.minute === 0
    ? `${h12} ${ampm}`
    : `${h12}:${String(p.minute).padStart(2, '0')} ${ampm}`
}

/** The 7 day-columns of the week containing `ref` (Monday-first). */
export function weekDays(ref: Date): Date[] {
  const start = startOfWeek(ref, { weekStartsOn: 1 })
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export { addDays, addWeeks, startOfWeek }

/** A guess at the user's own IANA timezone, for the default display zone. */
export function localTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

/** Friendly short name for a zone, e.g. "GMT+2" plus the city. */
export function zoneAbbrev(timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(new Date())
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? timeZone
  } catch {
    return timeZone
  }
}
