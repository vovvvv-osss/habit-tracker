import type { CSSProperties } from 'react'

type P = { className?: string; style?: CSSProperties }
const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  viewBox: '0 0 24 24',
  'aria-hidden': true,
}

export const IconToday = ({ className }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="m8 12.5 2.6 2.5L16 9.5" />
  </svg>
)
export const IconHabits = ({ className }: P) => (
  <svg {...base} className={className}>
    <rect x="3.5" y="4" width="17" height="16" rx="3" />
    <path d="M8 9h8M8 13h8M8 17h5" />
  </svg>
)
export const IconMore = ({ className }: P) => (
  <svg {...base} className={className}>
    <circle cx="6" cy="12" r="1.3" fill="currentColor" />
    <circle cx="12" cy="12" r="1.3" fill="currentColor" />
    <circle cx="18" cy="12" r="1.3" fill="currentColor" />
  </svg>
)
export const IconPlus = ({ className }: P) => (
  <svg {...base} strokeWidth={2.4} className={className}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)
export const IconCheck = ({ className }: P) => (
  <svg {...base} strokeWidth={3} className={className}>
    <path d="m5.5 12.5 4 4L18.5 7.5" />
  </svg>
)
export const IconFlame = ({ className, style }: P) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className} style={style}>
    <path d="M12.6 2.3c.4 2.6-.7 4.3-2 5.8C9.2 9.7 7.5 11.4 7.5 14.4a4.5 4.5 0 0 0 9 .3c.1-1.6-.5-2.9-1.4-3.9.1 1.4-.4 2.5-1.5 3 .6-2.7-.2-5.1-1.3-6.6 1.9.5 4.4 2.6 4.9 5.6.3-3.6-1.5-8.2-4.6-10.5Z" />
  </svg>
)
export const IconChevron = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="m9 6 6 6-6 6" />
  </svg>
)
export const IconShare = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M12 3v12M8 7l4-4 4 4" />
    <path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
  </svg>
)
export const IconSport = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />
  </svg>
)
export const IconGoals = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
  </svg>
)
export const IconJournal = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M6 3.5h11a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5Z" />
    <path d="M8.5 3.5v17M11.5 8h4M11.5 11.5h4" />
  </svg>
)
