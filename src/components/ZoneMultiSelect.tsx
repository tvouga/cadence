import { useMemo, useState } from 'react'
import { Check, ChevronDown, Globe } from 'lucide-react'
import type { TzItem } from '../state/settings'
import { zoneAbbrev } from '../lib/time'
import { COMMON_ZONES } from '../lib/zones'

interface ZoneMultiSelectProps {
  selected: string[]
  favorites: TzItem[]
  onChange: (next: string[]) => void
}

function cityOf(tz: string): string {
  return (tz.split('/').pop() ?? tz).replace(/_/g, ' ')
}
function allZones(): string[] {
  const intl = Intl as unknown as { supportedValuesOf?: (k: string) => string[] }
  return intl.supportedValuesOf?.('timeZone') ?? []
}

export function ZoneMultiSelect({
  selected,
  favorites,
  onChange,
}: ZoneMultiSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const ianaAll = useMemo(allZones, [])

  const favIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites])
  const q = query.trim().toLowerCase()

  // Curated common zones (minus ones already pinned as favorites).
  const common = useMemo(
    () =>
      COMMON_ZONES.filter((z) => !favIds.has(z.iana)).filter(
        (z) =>
          !q ||
          z.abbr.toLowerCase().includes(q) ||
          z.name.toLowerCase().includes(q) ||
          z.iana.toLowerCase().includes(q) ||
          cityOf(z.iana).toLowerCase().includes(q),
      ),
    [favIds, q],
  )

  // Full IANA list — only surfaced while searching, for anything not curated.
  const ianaExtra = useMemo(() => {
    if (!q) return []
    const known = new Set(COMMON_ZONES.map((z) => z.iana))
    return ianaAll
      .filter((z) => !favIds.has(z) && !known.has(z))
      .filter((z) => z.toLowerCase().includes(q))
      .slice(0, 40)
  }, [ianaAll, favIds, q])

  function toggle(id: string) {
    onChange(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id],
    )
  }
  function labelFor(id: string): string {
    const fav = favorites.find((f) => f.id === id)
    if (fav) return fav.nickname || cityOf(id)
    return COMMON_ZONES.find((z) => z.iana === id)?.abbr ?? cityOf(id)
  }

  const buttonText =
    selected.length === 0
      ? 'Choose timezones'
      : `${labelFor(selected[0])}${
          selected.length > 1 ? ` +${selected.length - 1}` : ''
        }`

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-lg bg-paper-soft px-2.5 py-1.5 text-sm text-ink-soft transition hover:bg-paper-sunk"
      >
        <Globe className="h-3.5 w-3.5 text-ink-faint" />
        <span className="max-w-[150px] truncate">{buttonText}</span>
        <ChevronDown className="h-3.5 w-3.5 text-ink-faint" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          {/* Opens upward — it lives inside a bottom-anchored panel. */}
          <div className="absolute bottom-full left-0 z-50 mb-1 max-h-80 w-72 overflow-hidden rounded-xl bg-paper shadow-pop">
            <div className="border-b border-line p-2">
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search (ET, CET, Tokyo…)"
                className="w-full rounded-lg bg-paper-soft px-2.5 py-1.5 text-sm text-ink outline-none ring-1 ring-transparent focus:ring-accent/30 placeholder:text-ink-faint"
              />
            </div>

            <div className="max-h-64 overflow-y-auto p-1">
              {favorites.length > 0 && (
                <>
                  <Heading>Favorites</Heading>
                  {favorites.map((f) => (
                    <Row
                      key={f.id}
                      primary={f.nickname || cityOf(f.id)}
                      secondary=""
                      trailing={zoneAbbrev(f.id)}
                      checked={selected.includes(f.id)}
                      onClick={() => toggle(f.id)}
                    />
                  ))}
                </>
              )}

              {common.length > 0 && (
                <>
                  <Heading>Common</Heading>
                  {common.map((z) => (
                    <Row
                      key={z.iana}
                      primary={z.abbr}
                      secondary={z.name}
                      trailing={zoneAbbrev(z.iana)}
                      checked={selected.includes(z.iana)}
                      onClick={() => toggle(z.iana)}
                    />
                  ))}
                </>
              )}

              {ianaExtra.length > 0 && (
                <>
                  <Heading>All zones</Heading>
                  {ianaExtra.map((z) => (
                    <Row
                      key={z}
                      primary={cityOf(z)}
                      secondary={z.split('/')[0]}
                      trailing={zoneAbbrev(z)}
                      checked={selected.includes(z)}
                      onClick={() => toggle(z)}
                    />
                  ))}
                </>
              )}

              {common.length === 0 && ianaExtra.length === 0 && (
                <p className="px-2 py-2 text-xs text-ink-faint">No matches.</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
      {children}
    </p>
  )
}

function Row({
  primary,
  secondary,
  trailing,
  checked,
  onClick,
}: {
  primary: string
  secondary: string
  trailing: string
  checked: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-paper-soft"
    >
      <span
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
          checked ? 'border-accent bg-accent' : 'border-paper-sunk'
        }`}
      >
        {checked && <Check className="h-3 w-3 text-white" />}
      </span>
      <span className="w-12 shrink-0 text-sm font-semibold text-ink-soft">
        {primary}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm text-ink-muted">
        {secondary}
      </span>
      <span className="shrink-0 text-[11px] tabular-nums text-ink-faint">
        {trailing}
      </span>
    </button>
  )
}
