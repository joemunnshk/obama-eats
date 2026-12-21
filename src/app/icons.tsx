const line = { viewBox: '0 0 16 16', width: 22, height: 22, 'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const BookmarkIcon = ({ filled = false }: { filled?: boolean }) => (
  <svg {...line} fill={filled ? 'currentColor' : 'none'}>
    <path d="M4 2.5h8v11L8 10.6 4 13.5z" />
  </svg>
)
export const MealsIcon = () => (
  <svg {...line}>
    <path d="M4.5 2v4.3a1.6 1.6 0 0 0 3.2 0V2M6.1 8v6M11.5 2c-1.3 0-2 1.7-2 4.2 0 1.8.7 2.8 2 2.8zM11.5 9v5" />
  </svg>
)
export const MapIcon = () => (
  <svg {...line}>
    <path d="M2 4l4-1.6 4 1.6 4-1.6v9.6L10 13.6 6 12 2 13.6zM6 2.4V12M10 4v9.6" />
  </svg>
)
export const NearIcon = () => (
  <svg {...line}>
    <path d="M13.6 2.4 2.4 7l4.8 1.8L9 13.6z" />
  </svg>
)
export const TodayIcon = () => (
  <svg {...line}>
    <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 2v2.6M10.5 2v2.6" />
  </svg>
)
export const MoreIcon = () => (
  <svg {...line}>
    <path d="M2.5 4h11M2.5 8h11M2.5 12h11" />
  </svg>
)
