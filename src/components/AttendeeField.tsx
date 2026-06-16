import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { looksLikeEmail, type Person } from '../lib/people'

interface AttendeeFieldProps {
  value: string[] // emails
  onChange: (next: string[]) => void
  search: (query: string) => Promise<Person[]>
}

export function AttendeeField({ value, onChange, search }: AttendeeFieldProps) {
  const [text, setText] = useState('')
  const [labels, setLabels] = useState<Record<string, string>>({})
  const [suggestions, setSuggestions] = useState<Person[]>([])
  const [active, setActive] = useState(0)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current)
    const q = text.trim()
    if (q.length < 2) {
      setSuggestions([])
      return
    }
    timer.current = window.setTimeout(async () => {
      const people = await search(q)
      // Hide anyone already added.
      setSuggestions(people.filter((p) => !value.includes(p.email)))
      setActive(0)
    }, 200)
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [text, search, value])

  function add(email: string, name?: string) {
    const e = email.trim()
    if (!e || value.some((v) => v.toLowerCase() === e.toLowerCase())) return
    if (name) setLabels((m) => ({ ...m, [e]: name }))
    onChange([...value, e])
    setText('')
    setSuggestions([])
  }
  function remove(email: string) {
    onChange(value.filter((v) => v !== email))
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (suggestions.length) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActive((a) => (a + 1) % suggestions.length)
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActive((a) => (a - 1 + suggestions.length) % suggestions.length)
        return
      }
    }
    if (e.key === 'Enter' || e.key === ',' || e.key === 'Tab') {
      const picked = suggestions[active]
      if (picked) {
        e.preventDefault()
        add(picked.email, picked.name)
      } else if (looksLikeEmail(text)) {
        e.preventDefault()
        add(text)
      }
      return
    }
    if (e.key === 'Backspace' && !text && value.length) {
      remove(value[value.length - 1])
    }
  }

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-paper-soft px-2 py-1.5">
        {value.map((email) => (
          <span
            key={email}
            className="flex items-center gap-1 rounded-md bg-paper px-2 py-0.5 text-xs text-ink-soft shadow-soft"
          >
            <span className="max-w-[140px] truncate">
              {labels[email] || email}
            </span>
            <button
              onClick={() => remove(email)}
              className="text-ink-faint transition hover:text-ink-muted"
              aria-label={`Remove ${email}`}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          data-allow-digits="true"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={value.length ? '' : 'Add people…'}
          className="min-w-[100px] flex-1 bg-transparent py-0.5 text-sm text-ink outline-none placeholder:text-ink-faint"
        />
      </div>

      {suggestions.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-10 mt-1 overflow-hidden rounded-xl bg-paper p-1 shadow-pop">
          {suggestions.map((p, i) => (
            <button
              key={p.email}
              onMouseEnter={() => setActive(i)}
              onClick={() => add(p.email, p.name)}
              className={`flex w-full flex-col items-start rounded-lg px-2.5 py-1.5 text-left transition ${
                i === active ? 'bg-paper-soft' : ''
              }`}
            >
              <span className="text-sm text-ink-soft">{p.name}</span>
              <span className="text-xs text-ink-faint">{p.email}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
