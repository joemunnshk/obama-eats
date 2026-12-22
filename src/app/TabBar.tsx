import type { ReactNode } from 'react'
import { navigate, type Route } from '../lib/route'
import { BookmarkIcon, MapIcon, MealsIcon, MoreIcon, NearIcon, TodayIcon } from './icons'

const TABS: { page: Route['page']; to: string; label: string; icon: ReactNode; also?: Route['page'][] }[] = [
  { page: 'grid', to: '/', label: 'Meals', icon: <MealsIcon /> },
  { page: 'map', to: '/map/', label: 'Map', icon: <MapIcon /> },
  { page: 'near', to: '/near/', label: 'Near me', icon: <NearIcon /> },
  { page: 'today', to: '/today/', label: 'Today', icon: <TodayIcon /> },
  { page: 'saved', to: '/saved/', label: 'Saved', icon: <BookmarkIcon /> },
  { page: 'more', to: '/more/', label: 'More', icon: <MoreIcon />, also: ['play', 'been', 'stats', 'privacy', 'support', 'credits'] },
]

/** `listHref` carries the filters over, so moving between Meals and Map keeps them. */
export function TabBar({ page, listHref }: { page: Route['page']; listHref: (to: 'grid' | 'map') => string }) {
  return (
    <nav className="tabs" aria-label="Main">
      {TABS.map((t) => (
        <button
          key={t.page}
          type="button"
          aria-current={t.page === page || t.also?.includes(page) ? 'page' : undefined}
          onClick={() => {
            if (page !== t.page) navigate(t.page === 'grid' || t.page === 'map' ? listHref(t.page) : t.to)
            window.scrollTo(0, 0)
          }}
        >
          {t.icon}
          {t.label}
        </button>
      ))}
    </nav>
  )
}
