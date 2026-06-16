import { useMemo, useState } from 'react'
import { Star, Trash2, X, Plus } from 'lucide-react'
import { setZones, useZones, type TzItem } from '../state/settings'
import { zoneAbbrev } from '../lib/time'

function allZones(): string[] {
  const intl = Intl as unknown as {
    supportedValuesOf?: (k: string) => string[]
  }
  return intl.supportedValuesOf?.('timeZone') ?? []
}

export function TimezoneManager({ onClose }: { onClose: () => void }) {
  const zones = useZones()
  const [adding, setAdding] = useState('')
  const options = useMemo(allZones, [])

  function update(i: number, patch: Partial<TzItem>) {
    setZones(zones.map((z, idx) => (idx === i ? { ...z, ...patch } : z)))
  }
  function remove(i: number) {
    setZones(zones.filter((_, idx) => idx !== i))
  }
  function makePrimary(i: number) {
    const z = zones[i]
    setZones([z, ...zones.filter((_, idx) => idx !== i)])
  }
  function add() {
    const id = adding.trim()
    if (!id || zones.some((z) => z.id === id)) return
    setZones([...zones, { id, nickname: '' }])
    setAdding('')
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
          <h2 className="text-[15px] font-semibold text-ink">Timezones</h2>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-paper-soft"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="max-h-[50vh] overflow-y-auto px-3 py-2">
          {zones.map((z, i) => (
            <div key={z.id} className="flex items-center gap-2 px-1 py-1.5">
              <button
                onClick={() => makePrimary(i)}
                title={i === 0 ? 'Primary (grid) zone' : 'Make primary'}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition ${
                  i === 0
                    ? 'text-accent'
                    : 'text-ink-faint hover:bg-paper-soft hover:text-ink-muted'
                }`}
              >
                <Star className={`h-4 w-4 ${i === 0 ? 'fill-current' : ''}`} />
              </button>
              <div className="min-w-0 flex-1">
                <input
                  value={z.nickname}
                  onChange={(e) => update(i, { nickname: e.target.value })}
                  placeholder="Nickname (optional)"
                  className="w-full bg-transparent text-sm font-medium text-ink outline-none placeholder:font-normal placeholder:text-ink-faint"
                />
                <p className="truncate text-xs text-ink-faint">
                  {z.id} · {zoneAbbrev(z.id)}
                </p>
              </div>
              {zones.length > 1 && (
                <button
                  onClick={() => remove(i)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-faint transition hover:bg-paper-soft hover:text-ink-muted"
                  aria-label="Remove"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 border-t border-line px-3 py-3">
          <input
            list="cadence-zones"
            value={adding}
            onChange={(e) => setAdding(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
            placeholder="Add a timezone (e.g. America/New_York)"
            className="flex-1 rounded-lg bg-paper-soft px-3 py-2 text-sm text-ink outline-none ring-1 ring-transparent focus:ring-accent/30"
          />
          <datalist id="cadence-zones">
            {options.map((z) => (
              <option key={z} value={z} />
            ))}
          </datalist>
          <button
            onClick={add}
            className="flex h-9 items-center gap-1 rounded-lg bg-ink px-3 text-sm font-medium text-white transition active:scale-95"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </div>
      </div>
    </div>
  )
}
