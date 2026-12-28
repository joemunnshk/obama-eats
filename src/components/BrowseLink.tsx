import type { ReactNode } from 'react'
import { isPlainClick, navigate } from '../lib/route'

export function BrowseLink({ filters, children, className, map }: {
  filters: Record<string, string>
  children: ReactNode
  className?: string
  map?: boolean
}) {
  const href = (map ? '/map/?' : '/?') + new URLSearchParams(filters)
  return (
    <a className={className} href={href} onClick={(ev) => {
      if (!isPlainClick(ev)) return
      ev.preventDefault()
      navigate(href)
      window.scrollTo(0, 0)
    }}>
      {children}
    </a>
  )
}
