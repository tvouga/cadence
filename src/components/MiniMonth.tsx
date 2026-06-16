import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  addDays,
  addMonths,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  format,
} from 'date-fns'

interface MiniMonthProps {
  /** The day whose week is currently shown in the main view. */
  refDate: Date
  onPick: (day: Date) => void
}

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export function MiniMonth({ refDate, onPick }: MiniMonthProps) {
  const [month, setMonth] = useState(() => startOfMonth(refDate))

  // Follow the main view when it jumps to another month.
  useEffect(() => {
    setMonth(startOfMonth(refDate))
  }, [refDate])

  const gridStart = startOfWeek(month, { weekStartsOn: 1 })
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const weekStart = startOfWeek(refDate, { weekStartsOn: 1 })
  const today = new Date()

  return (
    <div className="px-3 pt-3">
      <div className="mb-1.5 flex items-center justify-between px-1">
        <span className="text-sm font-semibold text-ink">
          {format(month, 'MMMM yyyy')}
        </span>
        <div className="flex items-center">
          <button
            onClick={() => setMonth((m) => addMonths(m, -1))}
            className="flex h-6 w-6 items-center justify-center rounded text-ink-muted transition hover:bg-paper-soft"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => setMonth((m) => addMonths(m, 1))}
            className="flex h-6 w-6 items-center justify-center rounded text-ink-muted transition hover:bg-paper-soft"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-y-0.5">
        {WEEKDAYS.map((d, i) => (
          <div
            key={i}
            className="py-1 text-center text-[10px] font-medium uppercase text-ink-faint"
          >
            {d}
          </div>
        ))}
        {cells.map((day) => {
          const inWeek =
            day >= weekStart && day < addDays(weekStart, 7)
          const isToday = isSameDay(day, today)
          const dim = !isSameMonth(day, month)
          return (
            <button
              key={day.toISOString()}
              onClick={() => onPick(day)}
              className={`relative mx-auto flex h-7 w-7 items-center justify-center rounded-full text-xs transition ${
                inWeek ? 'bg-accent-soft' : 'hover:bg-paper-soft'
              } ${
                isToday
                  ? 'font-semibold text-accent'
                  : dim
                    ? 'text-ink-faint'
                    : 'text-ink-soft'
              }`}
            >
              {day.getDate()}
            </button>
          )
        })}
      </div>
    </div>
  )
}
