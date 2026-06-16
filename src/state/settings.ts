import { useSyncExternalStore } from 'react'
import { localTimeZone } from '../lib/time'

/**
 * Local, reactive settings persisted to localStorage:
 *  - the timezones shown in parallel on the left rail (with optional nicknames)
 *  - which calendars are hidden from the grid
 */

export interface TzItem {
  id: string // IANA name, e.g. "Europe/Zurich"
  nickname: string // user label, e.g. "HQ" (optional)
}

const TZ_KEY = 'cadence.timezones'
const HIDDEN_KEY = 'cadence.hiddenCalendars'
const OH_KEY = 'cadence.officeHours'

const listeners = new Set<() => void>()
function emit() {
  listeners.forEach((l) => l())
}
function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

// ---- Timezones -------------------------------------------------------------

function readZones(): TzItem[] {
  try {
    const raw = localStorage.getItem(TZ_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as TzItem[]
      if (Array.isArray(parsed) && parsed.length) return parsed
    }
  } catch {
    /* ignore */
  }
  return [{ id: localTimeZone(), nickname: '' }]
}

let zonesCache: TzItem[] = readZones()

export function getZones(): TzItem[] {
  return zonesCache
}
export function setZones(next: TzItem[]) {
  zonesCache = next.length ? next : [{ id: localTimeZone(), nickname: '' }]
  localStorage.setItem(TZ_KEY, JSON.stringify(zonesCache))
  emit()
}
export function useZones(): TzItem[] {
  return useSyncExternalStore(subscribe, getZones)
}
/** The primary (left-most) zone — the grid is drawn in this one. */
export function usePrimaryZone(): string {
  return useZones()[0]?.id ?? localTimeZone()
}

// ---- Hidden calendars ------------------------------------------------------

function readHidden(): Set<string> {
  try {
    const raw = localStorage.getItem(HIDDEN_KEY)
    if (raw) return new Set(JSON.parse(raw) as string[])
  } catch {
    /* ignore */
  }
  return new Set()
}

let hiddenCache: Set<string> = readHidden()
// Stable snapshot reference so useSyncExternalStore doesn't loop.
let hiddenArray: string[] = [...hiddenCache]

export function getHidden(): string[] {
  return hiddenArray
}
export function isHidden(key: string): boolean {
  return hiddenCache.has(key)
}
export function toggleCalendar(key: string) {
  hiddenCache = new Set(hiddenCache)
  if (hiddenCache.has(key)) hiddenCache.delete(key)
  else hiddenCache.add(key)
  hiddenArray = [...hiddenCache]
  localStorage.setItem(HIDDEN_KEY, JSON.stringify(hiddenArray))
  emit()
}
export function useHiddenCalendars(): string[] {
  return useSyncExternalStore(subscribe, getHidden)
}

// ---- Office hours ----------------------------------------------------------

export interface OfficeHours {
  enabled: boolean
  /** Weekday numbers, 0=Sun … 6=Sat (matches Date.getDay()). */
  days: number[]
  startMin: number // minutes from midnight, in the primary zone
  endMin: number
  bookingUrl: string
  /** 'manual' = the window below; 'calendly' = synced availability. */
  source: 'manual' | 'calendly'
}

const DEFAULT_OH: OfficeHours = {
  enabled: false,
  days: [1, 2, 3, 4, 5], // Mon–Fri
  startMin: 14 * 60,
  endMin: 16 * 60,
  bookingUrl: '',
  source: 'manual',
}

function readOfficeHours(): OfficeHours {
  try {
    const raw = localStorage.getItem(OH_KEY)
    if (raw) return { ...DEFAULT_OH, ...(JSON.parse(raw) as OfficeHours) }
  } catch {
    /* ignore */
  }
  return DEFAULT_OH
}

let ohCache: OfficeHours = readOfficeHours()

export function getOfficeHours(): OfficeHours {
  return ohCache
}
export function setOfficeHours(next: OfficeHours) {
  ohCache = next
  localStorage.setItem(OH_KEY, JSON.stringify(next))
  emit()
}
export function useOfficeHours(): OfficeHours {
  return useSyncExternalStore(subscribe, getOfficeHours)
}

// ---- Calendly --------------------------------------------------------------

import type { CalendlyEventType, Interval } from '../lib/calendly'

export interface CalendlyState {
  token: string
  connected: boolean
  userUri?: string
  userName?: string
  scheduleName?: string
  timezone?: string
  byWeekday?: Record<number, Interval[]>
  /** All public event types on the account. */
  eventTypes?: CalendlyEventType[]
  /** Which event types' openings to show (each gets its own colored lane). */
  selectedTypeUris?: string[]
}

const CAL_KEY = 'cadence.calendly'
const DEFAULT_CAL: CalendlyState = { token: '', connected: false }

function readCalendly(): CalendlyState {
  try {
    const raw = localStorage.getItem(CAL_KEY)
    if (raw) return { ...DEFAULT_CAL, ...(JSON.parse(raw) as CalendlyState) }
  } catch {
    /* ignore */
  }
  return DEFAULT_CAL
}

let calCache: CalendlyState = readCalendly()

export function getCalendly(): CalendlyState {
  return calCache
}
export function setCalendly(next: CalendlyState) {
  calCache = next
  localStorage.setItem(CAL_KEY, JSON.stringify(next))
  emit()
}
export function useCalendly(): CalendlyState {
  return useSyncExternalStore(subscribe, getCalendly)
}

// ---- Copy language (for proposed-time text) --------------------------------

export type CopyLang = 'en' | 'fr'
const LANG_KEY = 'cadence.copyLang'

let langCache: CopyLang =
  localStorage.getItem(LANG_KEY) === 'fr' ? 'fr' : 'en'

export function getCopyLang(): CopyLang {
  return langCache
}
export function setCopyLang(lang: CopyLang) {
  langCache = lang
  localStorage.setItem(LANG_KEY, lang)
  emit()
}
export function useCopyLang(): CopyLang {
  return useSyncExternalStore(subscribe, getCopyLang)
}
