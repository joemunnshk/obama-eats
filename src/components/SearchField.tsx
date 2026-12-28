import { useId, useMemo, useRef, useState } from 'react'
import { suggest } from '../lib/search'

/**
 * The search box, with suggestions as you type and the number of meals behind
 * each. The list opens under the box on a wide window and over the bar at the
 * bottom of a phone.
 */
export function SearchField({
  value,
  onChange,
  countFor,
  className = '',
  count,
}: {
  value: string
  onChange: (v: string) => void
  /** How many meals a search would show, with the other filters kept. */
  countFor: (q: string) => number
  className?: string
  /** How many meals the search and filters leave, at the end of the box. */
  count?: string
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(-1)
  // Only while the list is open: every suggestion counts all the meals.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const items = useMemo(() => (open ? suggest(value, countFor) : []), [open, value])
  const shown = open && items.length > 0

  const close = () => {
    setOpen(false)
    setAt(-1)
  }
  const pick = (q: string) => {
    onChange(q)
    close()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!shown) return setOpen(true)
      const step = e.key === 'ArrowDown' ? 1 : -1
      // One stop is the box itself, so the arrows go round through it.
      setAt((old) => ((old + 1 + step + items.length + 1) % (items.length + 1)) - 1)
    } else if (e.key === 'Enter') {
      if (shown && items[at]) pick(items[at].q)
      else {
        close()
        // Puts the phone's keyboard away, so the results can be seen.
        input.current?.blur()
      }
    } else if (e.key === 'Escape' && shown) {
      // The first Escape closes the list. The browser would clear the box too.
      e.preventDefault()
      e.stopPropagation()
      close()
    }
  }

  return (
    <div
      className={`field field-search ${className}`}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close()
      }}
    >
      <label>
        <span className="field-label">Search</span>
        <span className="search-field">
          <svg className="search-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M10.6 10.6 14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <input
            ref={input}
            type="search"
            value={value}
            placeholder="Search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={shown}
            aria-controls={`${id}-list`}
            aria-activedescendant={shown && at >= 0 ? `${id}-${at}` : undefined}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            onKeyDown={onKeyDown}
            onChange={(e) => {
              onChange(e.target.value)
              setOpen(true)
              setAt(-1)
            }}
          />
          {!value && <span className="search-hint" aria-hidden="true">Search meals, cities or dates</span>}
        </span>
      </label>
      {count && (
        <span className="search-count" aria-live="polite">
          {count}
        </span>
      )}
      {value && (
        <button
          type="button"
          className="search-clear"
          aria-label="Clear search"
          onClick={() => {
            onChange('')
            input.current?.focus()
          }}
        >
          <svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      )}
      <ul className="search-list" id={`${id}-list`} role="listbox" aria-label="Suggestions" hidden={!shown}>
        {items.map((s, i) => (
          <li
            key={`${s.kind}-${s.q}`}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === at}
            className={i === at ? 'is-at' : undefined}
            // Keeps the box focused, so the list is still there for the click.
            onPointerDown={(e) => e.preventDefault()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(s.q)}
          >
            <span className="search-list-name">
              {s.label}
              {s.where && <span className="search-list-where">, {s.where}</span>}
            </span>
            <span className="search-list-kind">{s.kind}</span>
            <span className="search-list-n">{s.n.toLocaleString('en-GB')}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
