const line = { viewBox: '0 0 16 16', 'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const ShuffleIcon = () => (
  <svg {...line} width="15" height="15">
    <path d="M1.5 4.5h2.2c1.2 0 2 .6 2.7 1.6l2 3.3c.7 1.1 1.5 1.6 2.7 1.6h3M1.5 11h2.2c1.2 0 2-.5 2.7-1.6l2-3.3c.7-1 1.5-1.6 2.7-1.6h3M12 2.3l2.2 2.2L12 6.7M12 8.8l2.2 2.2-2.2 2.2" />
  </svg>
)

export const PinIcon = () => (
  <svg {...line} width="15" height="15">
    <path d="M8 14.2S3.2 10 3.2 6.4a4.8 4.8 0 0 1 9.6 0C12.8 10 8 14.2 8 14.2Z" />
    <circle cx="8" cy="6.4" r="1.6" />
  </svg>
)

export const GridIcon = () => (
  <svg {...line} width="15" height="15">
    <path d="M2.5 2.5h4v4h-4zM9.5 2.5h4v4h-4zM2.5 9.5h4v4h-4zM9.5 9.5h4v4h-4z" />
  </svg>
)

export const MapIcon = () => (
  <svg {...line} width="18" height="18" strokeWidth="1.2">
    <path d="M1 3l5-2 4 2 5-2v12l-5 2-4-2-5 2ZM6 1v12M10 3v12" />
  </svg>
)
