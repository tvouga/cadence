import { X } from 'lucide-react'

const SHORTCUTS: [string, string][] = [
  ['T', 'Jump to today'],
  ['← / →', 'Previous / next week'],
  ['N / P', 'Next / previous week'],
  ['C', 'New event'],
  ['R', 'Propose times mode'],
  ['O', 'Toggle office hours'],
  ['?', 'This help'],
  ['Esc', 'Close / exit'],
]

export function ShortcutsHelp({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm animate-pop-in rounded-2xl bg-paper p-5 shadow-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-ink">
            Keyboard shortcuts
          </h2>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-paper-soft"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <ul className="mt-3 flex flex-col gap-1.5">
          {SHORTCUTS.map(([key, label]) => (
            <li key={key} className="flex items-center justify-between text-sm">
              <span className="text-ink-soft">{label}</span>
              <kbd className="rounded-md border border-paper-sunk bg-paper-soft px-2 py-0.5 text-xs font-medium text-ink-muted">
                {key}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
