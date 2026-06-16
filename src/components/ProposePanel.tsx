import { useMemo, useState } from 'react'
import { Check, Clipboard, Loader2, Trash2, X } from 'lucide-react'
import type { Calendar } from '../providers/types'
import type { ProposedSlot } from './AppShell'
import { zoneAbbrev } from '../lib/time'
import { abbrFor } from '../lib/zones'
import { setCopyLang, useCopyLang, useZones } from '../state/settings'
import { ZoneMultiSelect } from './ZoneMultiSelect'

interface ProposePanelProps {
  slots: ProposedSlot[]
  primary: string
  calendars: Calendar[] // editable
  placing: boolean
  onRemove: (id: string) => void
  onClear: () => void
  onPlaceHolds: (calendarKey: string) => void
  onClose: () => void
}

export function ProposePanel({
  slots,
  primary,
  calendars,
  placing,
  onRemove,
  onClear,
  onPlaceHolds,
  onClose,
}: ProposePanelProps) {
  const favorites = useZones()
  const lang = useCopyLang()
  const [copied, setCopied] = useState(false)
  const [zones, setZones] = useState<string[]>([primary])
  const [calKey, setCalKey] = useState(
    () => (calendars.find((c) => c.isPrimary) ?? calendars[0])?.key,
  )

  const sorted = useMemo(
    () => [...slots].sort((a, b) => a.startISO.localeCompare(b.startISO)),
    [slots],
  )

  function fmt(
    iso: string,
    zone: string,
    opts: Intl.DateTimeFormatOptions,
    locale: string | string[] = [],
  ) {
    return new Intl.DateTimeFormat(locale, { timeZone: zone, ...opts }).format(
      new Date(iso),
    )
  }
  function zoneLabel(zone: string) {
    const fav = favorites.find((f) => f.id === zone)
    return (
      fav?.nickname ||
      abbrFor(zone) ||
      (zone.split('/').pop()?.replace(/_/g, ' ') ?? zone)
    )
  }
  // Display line for the on-screen list (always the primary zone, UI locale).
  function line(s: ProposedSlot) {
    const day = fmt(s.startISO, primary, { weekday: 'short', month: 'short', day: 'numeric' })
    const t = (iso: string) => fmt(iso, primary, { hour: 'numeric', minute: '2-digit' })
    return `${day}, ${t(s.startISO)} – ${t(s.endISO)}`
  }
  function dayTime(s: ProposedSlot, zone: string, locale: string) {
    const day = fmt(s.startISO, zone, { weekday: 'short', month: 'short', day: 'numeric' }, locale)
    const t = (iso: string) =>
      fmt(iso, zone, { hour: 'numeric', minute: '2-digit' }, locale)
    return `${day}, ${t(s.startISO)} – ${t(s.endISO)}`
  }

  async function copy() {
    const zs = zones.length ? zones : [primary]
    const locale = lang === 'fr' ? 'fr-FR' : 'en-US'
    const header =
      lang === 'fr'
        ? 'Voici quelques créneaux possibles'
        : 'Some times that could work'
    const colon = lang === 'fr' ? ' :' : ':' // French puts a space before colon

    let text: string
    if (zs.length === 1) {
      const z = zs[0]
      text =
        `${header} (${zoneLabel(z)}, ${zoneAbbrev(z)})${colon}\n` +
        sorted.map((s) => `• ${dayTime(s, z, locale)}`).join('\n')
    } else {
      text =
        `${header}${colon}\n\n` +
        sorted
          .map(
            (s, i) =>
              `Option ${i + 1}\n` +
              zs
                .map((z) => `  ${zoneLabel(z)}${colon} ${dayTime(s, z, locale)}`)
                .join('\n'),
          )
          .join('\n\n')
    }
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <div className="fixed bottom-5 left-1/2 z-40 w-[360px] -translate-x-1/2 animate-pop-in rounded-2xl bg-paper p-3 shadow-pop">
      <div className="flex items-center gap-2 px-1">
        <span className="flex h-6 items-center rounded-full bg-accent-soft px-2 text-xs font-semibold text-accent">
          Propose times
        </span>
        <span className="text-xs text-ink-faint">
          {slots.length} slot{slots.length === 1 ? '' : 's'}
        </span>
        <button
          onClick={onClose}
          className="ml-auto flex h-7 w-7 items-center justify-center rounded-full text-ink-muted transition hover:bg-paper-soft"
          aria-label="Exit propose mode"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {slots.length === 0 ? (
        <p className="px-1 py-3 text-sm text-ink-faint">
          Drag across the grid to add time options.
        </p>
      ) : (
        <ul className="mt-2 max-h-44 overflow-y-auto">
          {sorted.map((s) => (
            <li
              key={s.id}
              className="flex items-center gap-2 rounded-lg px-1 py-1.5 text-sm text-ink-soft hover:bg-paper-soft"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-accent" />
              <span className="flex-1">{line(s)}</span>
              <button
                onClick={() => onRemove(s.id)}
                className="flex h-6 w-6 items-center justify-center rounded text-ink-faint transition hover:bg-paper-sunk hover:text-ink-muted"
                aria-label="Remove"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-2 flex items-center gap-2 px-1">
        <span className="shrink-0 text-xs text-ink-faint">Show in</span>
        <ZoneMultiSelect
          selected={zones}
          favorites={favorites}
          onChange={setZones}
        />
        <div className="ml-auto flex items-center rounded-lg bg-paper-soft p-0.5 text-xs font-semibold">
          {(['en', 'fr'] as const).map((l) => (
            <button
              key={l}
              onClick={() => setCopyLang(l)}
              className={`rounded-md px-2 py-1 uppercase transition ${
                lang === l
                  ? 'bg-paper text-ink shadow-soft'
                  : 'text-ink-faint hover:text-ink-muted'
              }`}
              title={l === 'en' ? 'English' : 'Français'}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2 border-t border-line pt-2">
        <button
          onClick={copy}
          disabled={slots.length === 0}
          className="flex items-center gap-1.5 rounded-lg bg-paper-soft px-3 py-1.5 text-sm font-medium text-ink-soft transition hover:bg-paper-sunk disabled:opacity-50"
        >
          {copied ? (
            <Check className="h-4 w-4 text-accent" />
          ) : (
            <Clipboard className="h-4 w-4" />
          )}
          {copied ? 'Copied' : 'Copy text'}
        </button>

        {slots.length > 0 && (
          <button
            onClick={onClear}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-faint transition hover:bg-paper-soft hover:text-ink-muted"
            aria-label="Clear all"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}

        <button
          onClick={() => calKey && onPlaceHolds(calKey)}
          disabled={slots.length === 0 || !calKey || placing}
          className="ml-auto flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
        >
          {placing && <Loader2 className="h-4 w-4 animate-spin" />}
          Place holds
        </button>
      </div>

      {calendars.length > 1 && (
        <div className="mt-1.5 flex items-center gap-1.5 px-1 text-xs text-ink-faint">
          <span>Holds on</span>
          <select
            value={calKey}
            onChange={(e) => setCalKey(e.target.value)}
            className="min-w-0 flex-1 truncate rounded bg-paper-soft px-1.5 py-1 text-ink-soft outline-none"
          >
            {calendars.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  )
}
