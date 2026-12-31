// Iconos lineales del prototipo (DESIGN_SYSTEM §4.9): trazo 1,65, extremos redondeados, SVG local.
import type { ReactElement } from 'react';

const PATHS = {
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />,
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M20 21v-2a4 4 0 0 0-3-3.9" />
      <circle cx="10" cy="8" r="3.5" />
      <path d="M17 4.6a3.5 3.5 0 0 1 0 6.8" />
    </>
  ),
  route: (
    <>
      <circle cx="5" cy="5" r="2" />
      <circle cx="19" cy="5" r="2" />
      <circle cx="12" cy="19" r="2" />
      <path d="M5 7v3a5 5 0 0 0 5 5h2v2M19 7v3a5 5 0 0 1-5 5h-2" />
    </>
  ),
  layers: <path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path
        d="m10 2-.6 3a8 8 0 0 0-1.8 1L4.7 5 3 8l2.3 2a8 8 0 0 0 0 2L3 14l1.7 3 2.9-1a8 8 0 0 0 1.8 1l.6 3h4l.6-3a8 8 0 0 0 1.8-1l2.9 1 1.7-3-2.3-2a8 8 0 0 0 0-2L21 8l-1.7-3-2.9 1a8 8 0 0 0-1.8-1L14 2h-4Z"
        transform="translate(0 1)"
      />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
    </>
  ),
  moon: <path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z" />,
  logo: (
    <>
      <path d="M12 2.5 21.5 8v8L12 21.5 2.5 16V8L12 2.5Z" />
      <path d="m2.5 8 9.5 5.5L21.5 8M12 13.5v8M7.2 5.2l9.5 5.5" />
    </>
  ),
  zap: <path d="m13 2-9 12h7l-1 8 10-12h-7l1-8Z" />,
  terminal: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="m7 9 3 3-3 3M13 15h4" />
    </>
  ),
  compare: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M12 4v16M6 9h3M6 13h3M15 9h3M15 13h3" />
    </>
  ),
  merge: <path d="M5 3v4a5 5 0 0 0 5 5h4a5 5 0 0 1 5 5v4M5 21v-4a5 5 0 0 1 5-5M16 18l3 3 3-3" />,
  review: <path d="M3 8h16l-4-4M21 16H5l4 4M19 8l-4 4M5 16l4-4" />,
  shield: (
    <>
      <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  monitor: (
    <>
      <rect x="3" y="3" width="18" height="14" rx="2" />
      <path d="M12 17v4M8 21h8" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  // Herramientas del mapa (glifos del prototipo, DESIGN_SYSTEM §7.2).
  minus: <path d="M5 12h14" />,
  reset: <path d="M4 10a8 8 0 1 1 1 7M4 5v5h5" />,
  pause: <path d="M8 6v12m8-12v12" />,
  play: <path d="m8 5 11 7-11 7z" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m5 12 5 5L20 7" />,
  alert: (
    <>
      <path d="M12 3 2 20h20L12 3Z" />
      <path d="M12 10v4M12 17h.01" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </>
  ),
  disk: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 15h.01M11 15h6" />
    </>
  ),
  git: (
    <>
      <circle cx="6" cy="6" r="2" />
      <circle cx="6" cy="18" r="2" />
      <circle cx="18" cy="9" r="2" />
      <path d="M6 8v8M18 11c0 4-6 3-10 6" />
    </>
  ),
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4ZM14 6l4 4" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />,
  lock: (
    <>
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </>
  ),
} satisfies Record<string, ReactElement>;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {PATHS[name]}
    </svg>
  );
}
