import type { ReactNode } from 'react'
import { isPlainClick, mealPath, navigate } from '../lib/route'

/** A link to a meal's page that does not reload the site. */
export function MealAnchor({ id, className, label, children }: { id: string; className?: string; label?: string; children: ReactNode }) {
  return (
    <a
      className={className}
      href={mealPath(id)}
      aria-label={label}
      onClick={(ev) => {
        if (!isPlainClick(ev)) return
        ev.preventDefault()
        navigate(mealPath(id))
        window.scrollTo(0, 0)
      }}
    >
      {children}
    </a>
  )
}
