import { useState } from 'react'
import { Check, ChevronDown, Clipboard, Loader2, Link2, X } from 'lucide-react'
import {
  setCalendly,
  setOfficeHours,
  useCalendly,
  useOfficeHours,
  type OfficeHours,
} from '../state/settings'
import {
  colorForType,
  fetchCalendlyAvailability,
  fetchEventTypes,
  type CalendlyEventType,
} from '../lib/calendly'

const DAYS: [string, number][] = [
  ['Mon', 1],
  ['Tue', 2],
  ['Wed', 3],
  ['Thu', 4],
  ['Fri', 5],
  ['Sat', 6],
  ['Sun', 0],
]

function toTimeStr(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}
function toMinutes(value: string): number {
  const [h, m] = value.split(':').map(Number)
  return h * 60 + m
}

export function OfficeHoursModal({ onClose }: { onClose: () => void }) {
  const oh = useOfficeHours()
  const cal = useCalendly()
  const [copied, setCopied] = useState(false)
  const [token, setToken] = useState(cal.token)
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function update(patch: Partial<OfficeHours>) {
    setOfficeHours({ ...oh, ...patch })
  }
  function toggleDay(d: number) {
    update({
      days: oh.days.includes(d)
        ? oh.days.filter((x) => x !== d)
        : [...oh.days, d],
    })
  }
  async function copyLink() {
    if (!oh.bookingUrl) return
    try {
      await navigator.clipboard.writeText(oh.bookingUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* ignore */
    }
  }

  async function connect(tok: string) {
    const t = tok.trim()
    if (!t) return
    setConnecting(true)
    setError(null)
    try {
      const av = await fetchCalendlyAvailability(t)
      const types = await fetchEventTypes(t, av.userUri)
      setCalendly({
        token: t,
        connected: true,
        userUri: av.userUri,
        userName: av.userName,
        scheduleName: av.scheduleName,
        timezone: av.timezone,
        byWeekday: av.byWeekday,
        eventTypes: types,
        selectedTypeUris: types.map((t) => t.uri), // show all by default
      })
      update({ source: 'calendly', enabled: true, bookingUrl: av.schedulingUrl })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not connect')
      setCalendly({ token: t, connected: false })
    } finally {
      setConnecting(false)
    }
  }
  function disconnect() {
    setCalendly({ token: '', connected: false })
    setToken('')
    update({ source: 'manual' })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md animate-pop-in rounded-2xl bg-paper shadow-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-[15px] font-semibold text-ink">Office hours</h2>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-paper-soft"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-4 px-4 py-4">
          {/* Show on calendar */}
          <label className="flex items-center justify-between">
            <span className="text-sm font-medium text-ink-soft">
              Show on the calendar
            </span>
            <button
              onClick={() => update({ enabled: !oh.enabled })}
              className={`relative h-6 w-10 rounded-full transition ${
                oh.enabled ? 'bg-accent' : 'bg-paper-sunk'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-soft transition-all ${
                  oh.enabled ? 'left-[18px]' : 'left-0.5'
                }`}
              />
            </button>
          </label>

          {/* Source switch */}
          <div className="flex items-center rounded-lg bg-paper-soft p-0.5 text-sm font-medium">
            {(['manual', 'calendly'] as const).map((s) => (
              <button
                key={s}
                onClick={() => update({ source: s })}
                className={`flex-1 rounded-md py-1.5 capitalize transition ${
                  oh.source === s
                    ? 'bg-paper text-ink shadow-soft'
                    : 'text-ink-muted hover:text-ink-soft'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          {oh.source === 'manual' ? (
            <ManualControls oh={oh} update={update} toggleDay={toggleDay} />
          ) : (
            <CalendlySection
              connected={cal.connected}
              userName={cal.userName}
              timezone={cal.timezone}
              token={token}
              setToken={setToken}
              connecting={connecting}
              error={error}
              eventTypes={cal.eventTypes ?? []}
              selectedUris={cal.selectedTypeUris ?? []}
              onToggleType={(uri) => {
                const cur = cal.selectedTypeUris ?? []
                setCalendly({
                  ...cal,
                  selectedTypeUris: cur.includes(uri)
                    ? cur.filter((x) => x !== uri)
                    : [...cur, uri],
                })
              }}
              onConnect={() => connect(token)}
              onRefresh={() => connect(cal.token || token)}
              onDisconnect={disconnect}
            />
          )}

          {/* Booking link */}
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-ink-faint">
              Booking page
            </p>
            <div className="flex items-center gap-2">
              <input
                value={oh.bookingUrl}
                onChange={(e) => update({ bookingUrl: e.target.value })}
                readOnly={oh.source === 'calendly' && cal.connected}
                placeholder="https://calendly.com/you/30min"
                className="flex-1 rounded-lg bg-paper-soft px-3 py-2 text-sm text-ink outline-none ring-1 ring-transparent focus:ring-accent/30 placeholder:text-ink-faint"
              />
              <button
                onClick={copyLink}
                disabled={!oh.bookingUrl}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-paper-soft text-ink-muted transition hover:bg-paper-sunk disabled:opacity-40"
                aria-label="Copy link"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-accent" />
                ) : (
                  <Clipboard className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function ManualControls({
  oh,
  update,
  toggleDay,
}: {
  oh: OfficeHours
  update: (patch: Partial<OfficeHours>) => void
  toggleDay: (d: number) => void
}) {
  return (
    <>
      <div>
        <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-ink-faint">
          Days
        </p>
        <div className="flex flex-wrap gap-1.5">
          {DAYS.map(([label, d]) => {
            const on = oh.days.includes(d)
            return (
              <button
                key={d}
                onClick={() => toggleDay(d)}
                className={`rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                  on
                    ? 'bg-accent text-white'
                    : 'bg-paper-soft text-ink-muted hover:bg-paper-sunk'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex-1">
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-ink-faint">
            From
          </p>
          <input
            type="time"
            value={toTimeStr(oh.startMin)}
            onChange={(e) => update({ startMin: toMinutes(e.target.value) })}
            className="w-full rounded-lg bg-paper-soft px-3 py-2 text-sm text-ink outline-none ring-1 ring-transparent focus:ring-accent/30"
          />
        </div>
        <div className="flex-1">
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-ink-faint">
            To
          </p>
          <input
            type="time"
            value={toTimeStr(oh.endMin)}
            onChange={(e) => update({ endMin: toMinutes(e.target.value) })}
            className="w-full rounded-lg bg-paper-soft px-3 py-2 text-sm text-ink outline-none ring-1 ring-transparent focus:ring-accent/30"
          />
        </div>
      </div>
    </>
  )
}

function CalendlySection({
  connected,
  userName,
  timezone,
  token,
  setToken,
  connecting,
  error,
  eventTypes,
  selectedUris,
  onToggleType,
  onConnect,
  onRefresh,
  onDisconnect,
}: {
  connected: boolean
  userName?: string
  timezone?: string
  token: string
  setToken: (v: string) => void
  connecting: boolean
  error: string | null
  eventTypes: CalendlyEventType[]
  selectedUris: string[]
  onToggleType: (uri: string) => void
  onConnect: () => void
  onRefresh: () => void
  onDisconnect: () => void
}) {
  if (connected) {
    return (
      <div className="rounded-xl bg-paper-soft p-3">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-accent" />
          <p className="text-sm font-medium text-ink">
            Connected{userName ? ` · ${userName}` : ''}
          </p>
        </div>
        <p className="mt-1 text-xs text-ink-muted">
          Showing real openings · {timezone}
        </p>

        {eventTypes.length > 0 ? (
          <div className="mt-2">
            <p className="mb-1 text-xs text-ink-muted">Booking types</p>
            <TypeMultiSelect
              eventTypes={eventTypes}
              selectedUris={selectedUris}
              onToggle={onToggleType}
            />
          </div>
        ) : (
          <p className="mt-2 text-xs text-ink-faint">
            No public event types found on this account.
          </p>
        )}

        <div className="mt-3 flex items-center gap-2">
          <button
            onClick={onRefresh}
            disabled={connecting}
            className="flex items-center gap-1.5 rounded-lg bg-paper px-3 py-1.5 text-sm font-medium text-ink-soft shadow-soft transition hover:bg-paper-sunk disabled:opacity-50"
          >
            {connecting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Refresh
          </button>
          <button
            onClick={onDisconnect}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink-muted transition hover:bg-paper-sunk"
          >
            Disconnect
          </button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-ink-faint">
        Calendly token
      </p>
      <div className="flex items-center gap-2">
        <input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onConnect()}
          placeholder="Personal access token"
          className="flex-1 rounded-lg bg-paper-soft px-3 py-2 text-sm text-ink outline-none ring-1 ring-transparent focus:ring-accent/30 placeholder:text-ink-faint"
        />
        <button
          onClick={onConnect}
          disabled={!token.trim() || connecting}
          className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
        >
          {connecting && <Loader2 className="h-4 w-4 animate-spin" />}
          Connect
        </button>
      </div>
      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
      <p className="mt-1.5 text-xs text-ink-faint">
        Calendly → Integrations → API &amp; webhooks → Personal access tokens.
        Shows your real bookable times. The token stays in this browser.
      </p>
    </div>
  )
}

function TypeMultiSelect({
  eventTypes,
  selectedUris,
  onToggle,
}: {
  eventTypes: CalendlyEventType[]
  selectedUris: string[]
  onToggle: (uri: string) => void
}) {
  const [open, setOpen] = useState(false)
  const count = selectedUris.length
  const label =
    count === 0
      ? 'None selected'
      : count === eventTypes.length
        ? 'All types'
        : `${count} selected`

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 rounded-lg bg-paper px-3 py-2 text-sm shadow-soft transition hover:bg-paper-sunk"
      >
        <span className="flex -space-x-1">
          {selectedUris.slice(0, 5).map((uri) => (
            <span
              key={uri}
              className="h-3 w-3 rounded-full ring-2 ring-paper"
              style={{ backgroundColor: colorForType(eventTypes, uri) }}
            />
          ))}
        </span>
        <span className="flex-1 text-left text-ink-soft">{label}</span>
        <ChevronDown className="h-4 w-4 text-ink-faint" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute left-0 right-0 z-50 mt-1 max-h-56 overflow-y-auto rounded-xl bg-paper p-1 shadow-pop">
            {eventTypes.map((t) => {
              const on = selectedUris.includes(t.uri)
              return (
                <button
                  key={t.uri}
                  onClick={() => onToggle(t.uri)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-paper-soft"
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: colorForType(eventTypes, t.uri) }}
                  />
                  <span className="min-w-0 flex-1 truncate text-sm text-ink-soft">
                    {t.name}
                  </span>
                  <span className="shrink-0 text-[11px] text-ink-faint">
                    {t.duration} min
                  </span>
                  {on ? (
                    <Check className="h-4 w-4 shrink-0 text-accent" />
                  ) : (
                    <span className="h-4 w-4 shrink-0" />
                  )}
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
